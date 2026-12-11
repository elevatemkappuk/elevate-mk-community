import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { CommunityApiService, CommunityEventDetail, CommunityEventMedia } from '../api/community-api.service';
import { CommunityApiError, CommunityAuthService } from '../api/community-auth.service';
import { CommunityHeaderComponent } from '../shared/ui/community-header/community-header.component';

export type CommunityEventDetailError = 'server' | 'unavailable' | 'authorization';

export function classifyCommunityEventDetailError(status: number): CommunityEventDetailError {
  if (status === 0 || status >= 500) return 'server';
  if (status === 401 || status === 403) return 'authorization';
  return 'unavailable';
}

@Component({ selector: 'app-community-event-detail-page', imports: [CommunityHeaderComponent, RouterLink], templateUrl: './community-event-detail-page.component.html', styleUrl: './community-event-detail-page.component.scss', changeDetection: ChangeDetectionStrategy.OnPush })
export class CommunityEventDetailPageComponent implements OnInit, OnDestroy {
  private readonly api = inject(CommunityApiService); private readonly auth = inject(CommunityAuthService); private readonly route = inject(ActivatedRoute); private readonly router = inject(Router);
  private routeSubscription?: Subscription; private requestSubscription?: Subscription; private authEpochSubscription?: Subscription; private requestSequence = 0;
  readonly event = signal<CommunityEventDetail | null>(null); readonly loading = signal(true); readonly error = signal<CommunityEventDetailError | null>(null); readonly signingOut = signal(false); readonly calendarLoading = signal(false); readonly calendarError = signal(false); readonly shareMessage = signal('');
  readonly galleryIndex = signal(0);

  ngOnInit(): void { this.authEpochSubscription = this.auth.authenticationEpoch$.subscribe(() => { this.requestSequence += 1; this.requestSubscription?.unsubscribe(); this.event.set(null); this.loading.set(false); this.error.set('authorization'); this.calendarLoading.set(false); this.calendarError.set(true); }); this.routeSubscription = this.route.paramMap.subscribe((params) => this.load(params.get('eventId'))); }
  ngOnDestroy(): void { this.routeSubscription?.unsubscribe(); this.requestSubscription?.unsubscribe(); this.authEpochSubscription?.unsubscribe(); }
  signOut(): void { if (this.signingOut()) return; this.event.set(null); this.auth.logout().subscribe({ next: () => this.router.navigateByUrl('/join'), error: () => this.signingOut.set(false) }); this.signingOut.set(true); }
  retry(): void { this.load(this.route.snapshot.paramMap.get('eventId')); }
  dateLabel(): string { const event = this.event(); return event ? new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: event.timezone }).format(new Date(event.start_at)) : ''; }
  timeLabel(): string { const event = this.event(); return event ? new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: event.timezone }).format(new Date(event.start_at)) : ''; }
  endTimeLabel(): string { const event = this.event(); return event?.end_at ? new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: event.timezone }).format(new Date(event.end_at)) : ''; }
  gallery(): CommunityEventMedia[] { return (this.event()?.media ?? []).filter((media) => (media.media_kind === 'IMAGE' || media.media_kind === 'VIDEO') && media.preview_url); }
  activeGalleryMedia(): CommunityEventMedia | null { return this.gallery()[this.galleryIndex()] ?? null; }
  selectGallery(index: number): void { if (index >= 0 && index < this.gallery().length) this.galleryIndex.set(index); }
  canCalendar(): boolean { const event = this.event(); return Boolean(event && event.status !== 'CANCELLED' && event.status !== 'POSTPONED' && event.lifecycle !== 'past'); }
  canonicalUrl(): string { const event = this.event(); if (event?.canonical_url && this.safeExternalUrl(event.canonical_url)) return event.canonical_url; const id = event?.public_id ?? ''; return `${window.location.origin}/community/events/${encodeURIComponent(id)}/`; }
  isVideo(media: CommunityEventMedia | null): boolean { return media?.media_kind === 'VIDEO'; }
  async share(): Promise<void> { const url = this.canonicalUrl(); this.shareMessage.set(''); try { if (typeof navigator !== 'undefined' && navigator.share) { await navigator.share({ title: this.event()?.name ?? 'Elevate MK Event', url }); this.shareMessage.set('Event link ready to share.'); return; } await this.copyText(url); this.shareMessage.set('Event link copied.'); } catch { this.shareMessage.set('Sharing was cancelled or unavailable.'); } }
  async copyLink(): Promise<void> { try { await this.copyText(this.canonicalUrl()); this.shareMessage.set('Event link copied.'); } catch { this.shareMessage.set('Copy is unavailable. Select the Event URL from your browser.'); } }
  safeExternalUrl(url: string | null | undefined): string | null { if (!url) return null; try { const parsed = new URL(url); return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : null; } catch { return null; } }
  speakerNames(speakers: Array<{ display_name: string }> | undefined): string { return speakers?.map((speaker) => speaker.display_name).join(', ') ?? ''; }
  agendaTime(value: string): string { const timezone = this.event()?.timezone; return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: timezone }).format(new Date(value)); }
  downloadCalendar(): void { if (!this.event() || !this.canCalendar() || this.calendarLoading()) return; this.calendarLoading.set(true); this.calendarError.set(false); const epoch = this.auth.getAuthenticationEpoch(); this.api.downloadEventCalendar(this.event()!.public_id).subscribe({ next: (blob) => { if (epoch !== this.auth.getAuthenticationEpoch()) return; const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = `event-${this.event()!.public_id}.ics`; anchor.click(); URL.revokeObjectURL(url); this.calendarLoading.set(false); }, error: (error: CommunityApiError) => { if (error.status === 401) this.auth.clearCurrentUser(); if (epoch !== this.auth.getAuthenticationEpoch()) return; this.calendarLoading.set(false); this.calendarError.set(true); } }); }

  private load(publicId: string | null): void { const sequence = ++this.requestSequence; this.requestSubscription?.unsubscribe(); this.event.set(null); this.galleryIndex.set(0); this.loading.set(true); this.error.set(null); if (!publicId) { this.loading.set(false); this.error.set('unavailable'); return; } const epoch = this.auth.getAuthenticationEpoch(); this.requestSubscription = this.api.getEvent(publicId).subscribe({ next: (event) => { if (sequence !== this.requestSequence || epoch !== this.auth.getAuthenticationEpoch()) return; this.event.set(event); this.loading.set(false); }, error: (error: CommunityApiError) => { if (error.status === 401) this.auth.clearCurrentUser(); if (sequence !== this.requestSequence || epoch !== this.auth.getAuthenticationEpoch()) return; this.loading.set(false); this.error.set(classifyCommunityEventDetailError(error.status)); } }); }
  private async copyText(value: string): Promise<void> { if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) { await navigator.clipboard.writeText(value); return; } const textarea = document.createElement('textarea'); textarea.value = value; textarea.setAttribute('readonly', ''); textarea.style.position = 'fixed'; textarea.style.opacity = '0'; document.body.appendChild(textarea); textarea.select(); const copied = document.execCommand('copy'); textarea.remove(); if (!copied) throw new Error('copy failed'); }
}
