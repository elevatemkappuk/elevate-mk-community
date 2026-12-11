import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable, Subscription } from 'rxjs';
import { CommunityApiService, CommunityEvent, CommunityEventSeries, CommunitySpeakerProfile, CommunitySponsorProfile } from '../api/community-api.service';
import { CommunityApiError as AuthApiError, CommunityAuthService } from '../api/community-auth.service';
import { CommunityHeaderComponent } from '../shared/ui/community-header/community-header.component';
import { CommunityEventCardComponent } from './community-event-card.component';
import { API_CONFIG } from '../core/http/api-config';

type Resource = CommunityEventSeries | CommunitySpeakerProfile | CommunitySponsorProfile;
export type CommunityRelatedResourceError = 'server' | 'unavailable' | 'authorization';

export function classifyCommunityRelatedResourceError(status: number): CommunityRelatedResourceError {
  if (status === 0 || status >= 500) return 'server';
  if (status === 401 || status === 403) return 'authorization';
  return 'unavailable';
}
@Component({ selector: 'app-community-related-resource-page', imports: [CommunityHeaderComponent, CommunityEventCardComponent, RouterLink], templateUrl: './community-related-resource-page.component.html', styleUrl: './community-related-resource-page.component.scss', changeDetection: ChangeDetectionStrategy.OnPush })
export class CommunityRelatedResourcePageComponent implements OnInit, OnDestroy {
  private readonly api = inject(CommunityApiService); private readonly auth = inject(CommunityAuthService); private readonly route = inject(ActivatedRoute); private readonly router = inject(Router); private readonly apiConfig = inject(API_CONFIG); private subscription?: Subscription; private requestSubscription?: Subscription; private authEpochSubscription?: Subscription; private sequence = 0;
  readonly resource = signal<Resource | null>(null); readonly kind = signal<'series' | 'speaker' | 'sponsor'>('series'); readonly loading = signal(true); readonly error = signal<CommunityRelatedResourceError | null>(null); readonly signingOut = signal(false);
  ngOnInit(): void { this.authEpochSubscription = this.auth.authenticationEpoch$.subscribe(() => { this.sequence += 1; this.requestSubscription?.unsubscribe(); this.resource.set(null); this.loading.set(false); this.error.set('authorization'); }); this.subscription = this.route.paramMap.subscribe((params) => { const kind = (this.route.snapshot.data['resource'] ?? 'series') as 'series' | 'speaker' | 'sponsor'; this.kind.set(kind); this.load(kind, params.get('resourceId')); }); }
  ngOnDestroy(): void { this.subscription?.unsubscribe(); this.requestSubscription?.unsubscribe(); this.authEpochSubscription?.unsubscribe(); }
  signOut(): void { if (this.signingOut()) return; this.sequence += 1; this.requestSubscription?.unsubscribe(); this.resource.set(null); this.signingOut.set(true); this.auth.logout().subscribe({ next: () => this.router.navigateByUrl('/join'), error: () => this.signingOut.set(false) }); }
  retry(): void { this.load(this.kind(), this.route.snapshot.paramMap.get('resourceId')); }
  title(): string { const resource = this.resource(); return resource ? ('title' in resource ? resource.title : resource.display_name) : ''; }
  description(): string { const resource = this.resource(); return resource ? ('short_description' in resource ? resource.short_description : 'description' in resource ? resource.description : resource.professional_headline || '') : ''; }
  occurrences(): CommunityEvent[] { const resource = this.resource(); if (!resource || !('occurrences' in resource)) return []; return resource.occurrences.map((occurrence) => ({ ...occurrence, short_description: '', format: resource.format, category: resource.category } as CommunityEvent)); }
  engagements(): Array<{ public_id: string; name: string; start_at: string; lifecycle: string; role?: string }> { const resource = this.resource(); return resource && 'engagements' in resource ? resource.engagements as Array<{ public_id: string; name: string; start_at: string; lifecycle: string; role?: string }> : resource && 'recognitions' in resource ? resource.recognitions : []; }
  occurrenceDate(event: { start_at: string; timezone?: string }): string { return new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: event.timezone || 'UTC' }).format(new Date(event.start_at)); }
  photoUrl(): string | null { return this.kind() === 'speaker' && this.resource() ? `${this.apiBase()}/community/speakers/${this.resource()!.public_id}/photo/preview/` : null; }
  logoUrl(): string | null { return this.kind() === 'sponsor' && this.resource() ? `${this.apiBase()}/community/sponsors/${this.resource()!.public_id}/logo/preview/` : null; }
  safeExternalUrl(url: string | null | undefined): string | null { if (!url) return null; try { const parsed = new URL(url); return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : null; } catch { return null; } }
  private apiBase(): string { return this.apiConfig.apiBaseUrl.replace(/\/$/, ''); }
  private load(kind: 'series' | 'speaker' | 'sponsor', publicId: string | null): void { const sequence = ++this.sequence; this.requestSubscription?.unsubscribe(); this.loading.set(true); this.error.set(null); this.resource.set(null); if (!publicId) { this.loading.set(false); this.error.set('unavailable'); return; } const epoch = this.auth.getAuthenticationEpoch(); const request$: Observable<Resource> = (kind === 'series' ? this.api.getEventSeries(publicId) : kind === 'speaker' ? this.api.getSpeaker(publicId) : this.api.getSponsor(publicId)) as Observable<Resource>; this.requestSubscription = request$.subscribe({ next: (resource: Resource) => { if (sequence !== this.sequence || epoch !== this.auth.getAuthenticationEpoch()) return; this.resource.set(resource); this.loading.set(false); }, error: (error: AuthApiError) => { if (error.status === 401) this.auth.clearCurrentUser(); if (sequence !== this.sequence || epoch !== this.auth.getAuthenticationEpoch()) return; this.loading.set(false); this.error.set(classifyCommunityRelatedResourceError(error.status)); } }); }
}
