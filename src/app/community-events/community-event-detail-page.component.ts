import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { CommunityApiService, CommunityEventAttendanceVisibility, CommunityEventDetail, CommunityEventMedia, CommunityEventParticipation, CommunityParticipationRecord, CommunityRegistrationAvailability } from '../api/community-api.service';
import { CommunityApiError, CommunityAuthService } from '../api/community-auth.service';
import { CommunityHeaderComponent } from '../shared/ui/community-header/community-header.component';
import { communityTicketStatus, CommunityTicketStatus } from '../shared/ui/community-ticket-status';
import { CommunityEventAttendeePreviewComponent } from './community-event-attendee-preview.component';

export type CommunityEventDetailError = 'server' | 'unavailable' | 'authorization' | 'contract';
export type CommunityParticipationError = 'server' | 'network' | 'unavailable' | 'authorization' | 'eligibility' | 'availability' | 'already_registered' | 'stale' | 'expired';

export function classifyCommunityParticipationError(error: CommunityApiError): CommunityParticipationError {
  const code = typeof error.body === 'object' && error.body !== null && 'code' in error.body ? String((error.body as { code?: unknown }).code) : '';
  if (code === 'already_registered') return 'already_registered';
  if (code === 'event_unavailable' || error.status === 404) return 'unavailable';
  if (code === 'reconfirmation_expired') return 'expired';
  if (code === 'stale_reconfirmation' || code === 'stale_participation') return 'stale';
  if (error.status === 401 || error.status === 403 || code === 'community_access_unavailable') return 'authorization';
  if (code.includes('eligib') || code.includes('membership')) return 'eligibility';
  if (code.includes('registration') || code.includes('capacity') || code.includes('paused') || code.includes('closed') || code.includes('full')) return 'availability';
  if (error.status === 0) return 'network';
  return 'server';
}

export function classifyCommunityEventDetailError(status: number): CommunityEventDetailError {
  if (status === 0 || status >= 500) return 'server';
  if (status === 401 || status === 403) return 'authorization';
  return 'unavailable';
}

export function canonicalCommunityEventUrl(event: Pick<CommunityEventDetail, 'public_id' | 'canonical_url'> | null | undefined): string | null {
  const value = event?.canonical_url;
  if (!value) return null;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && parsed.pathname === `/community/events/${event?.public_id}/`
      ? parsed.toString()
      : null;
  } catch {
    return null;
  }
}

export function isCommunityFullEventDetail(event: CommunityEventDetail): boolean {
  return event.membership_required !== true
    && typeof event.description_html === 'string'
    && Array.isArray(event.media)
    && Array.isArray(event.speakers)
    && Array.isArray(event.sponsors);
}

@Component({ selector: 'app-community-event-detail-page', imports: [CommunityHeaderComponent, RouterLink, CommunityEventAttendeePreviewComponent], templateUrl: './community-event-detail-page.component.html', styleUrl: './community-event-detail-page.component.scss', changeDetection: ChangeDetectionStrategy.OnPush })
export class CommunityEventDetailPageComponent implements OnInit, OnDestroy {
  private readonly api = inject(CommunityApiService); private readonly auth = inject(CommunityAuthService); private readonly route = inject(ActivatedRoute); private readonly router = inject(Router);
  private routeSubscription?: Subscription; private requestSubscription?: Subscription; private participationSubscription?: Subscription; private attendanceVisibilitySubscription?: Subscription; private calendarSubscription?: Subscription; private authEpochSubscription?: Subscription; private requestSequence = 0;
  readonly event = signal<CommunityEventDetail | null>(null); readonly loading = signal(true); readonly error = signal<CommunityEventDetailError | null>(null); readonly signingOut = signal(false); readonly calendarLoading = signal(false); readonly calendarError = signal(false); readonly shareMessage = signal('');
  readonly participation = signal<CommunityEventParticipation | null>(null); readonly participationLoading = signal(false); readonly participationSubmitting = signal(false); readonly participationError = signal<CommunityParticipationError | null>(null); readonly participationMessage = signal(''); readonly confirmingCancel = signal(false);
  readonly attendanceVisibility = signal<boolean | null>(null); readonly savedAttendanceVisibility = signal<boolean | null>(null); readonly attendanceGlobalVisibility = signal<boolean | null>(null); readonly attendanceEffectiveVisibility = signal<boolean | null>(null); readonly attendanceVisibilityEventId = signal<string | null>(null); readonly attendanceVisibilityAvailable = signal(false); readonly attendanceVisibilityLoading = signal(false); readonly attendanceVisibilitySaving = signal(false); readonly attendanceVisibilityError = signal(''); readonly attendanceVisibilityMessage = signal(''); readonly attendeePreviewRefresh = signal(0);
  readonly galleryIndex = signal(0);

  ngOnInit(): void { this.authEpochSubscription = this.auth.authenticationEpoch$.subscribe(() => { this.requestSequence += 1; this.requestSubscription?.unsubscribe(); this.participationSubscription?.unsubscribe(); this.attendanceVisibilitySubscription?.unsubscribe(); this.calendarSubscription?.unsubscribe(); this.event.set(null); this.participation.set(null); this.clearAttendanceVisibility(); this.loading.set(false); this.participationLoading.set(false); this.participationSubmitting.set(false); this.confirmingCancel.set(false); this.error.set('authorization'); this.participationError.set('authorization'); this.calendarLoading.set(false); this.calendarError.set(true); }); this.routeSubscription = this.route.paramMap.subscribe((params) => this.load(params.get('eventId'))); }
  ngOnDestroy(): void { this.routeSubscription?.unsubscribe(); this.requestSubscription?.unsubscribe(); this.participationSubscription?.unsubscribe(); this.attendanceVisibilitySubscription?.unsubscribe(); this.calendarSubscription?.unsubscribe(); this.authEpochSubscription?.unsubscribe(); }
  signOut(): void { if (this.signingOut()) return; this.requestSequence += 1; this.requestSubscription?.unsubscribe(); this.participationSubscription?.unsubscribe(); this.calendarSubscription?.unsubscribe(); this.event.set(null); this.participation.set(null); this.auth.logout().subscribe({ next: () => this.router.navigateByUrl('/join'), error: () => this.signingOut.set(false) }); this.signingOut.set(true); }
  retry(): void { this.load(this.route.snapshot.paramMap.get('eventId')); }
  dateLabel(): string { const event = this.event(); return event ? new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: event.timezone }).format(new Date(event.start_at)) : ''; }
  timeLabel(): string { const event = this.event(); return event ? new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: event.timezone }).format(new Date(event.start_at)) : ''; }
  endTimeLabel(): string { const event = this.event(); return event?.end_at ? new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: event.timezone }).format(new Date(event.end_at)) : ''; }
  gallery(): CommunityEventMedia[] { return (this.event()?.media ?? []).filter((media) => (media.media_kind === 'IMAGE' || media.media_kind === 'VIDEO') && media.preview_url); }
  activeGalleryMedia(): CommunityEventMedia | null { return this.gallery()[this.galleryIndex()] ?? null; }
  selectGallery(index: number): void { if (index >= 0 && index < this.gallery().length) this.galleryIndex.set(index); }
  canCalendar(): boolean { const event = this.event(); return Boolean(event && event.status !== 'CANCELLED' && event.status !== 'POSTPONED' && event.lifecycle !== 'past'); }
  canonicalUrl(): string | null { return canonicalCommunityEventUrl(this.event()); }
  isVideo(media: CommunityEventMedia | null): boolean { return media?.media_kind === 'VIDEO'; }
  async share(): Promise<void> { const url = this.canonicalUrl(); this.shareMessage.set(''); if (!url) { this.shareMessage.set('Sharing is unavailable for this Event.'); return; } try { if (typeof navigator !== 'undefined' && navigator.share) { await navigator.share({ title: this.event()?.name ?? 'Elevate MK Event', url }); this.shareMessage.set('Event link ready to share.'); return; } await this.copyText(url); this.shareMessage.set('Event link copied.'); } catch { this.shareMessage.set('Sharing was cancelled or unavailable.'); } }
  async copyLink(): Promise<void> { const url = this.canonicalUrl(); if (!url) { this.shareMessage.set('Copy is unavailable for this Event.'); return; } try { await this.copyText(url); this.shareMessage.set('Event link copied.'); } catch { this.shareMessage.set('Copy is unavailable. Select the Event URL from your browser.'); } }
  safeExternalUrl(url: string | null | undefined): string | null { if (!url) return null; try { const parsed = new URL(url); return parsed.protocol === 'https:' ? parsed.toString() : null; } catch { return null; } }
  speakerNames(speakers: Array<{ display_name: string }> | undefined): string { return speakers?.map((speaker) => speaker.display_name).join(', ') ?? ''; }
  agendaTime(value: string): string { const timezone = this.event()?.timezone; return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: timezone }).format(new Date(value)); }
  availabilityLabel(value: CommunityRegistrationAvailability): string { return ({ AVAILABLE: 'Registration open', DISABLED: 'Registration unavailable', NOT_CONFIGURED: 'External registration', EVENT_UNAVAILABLE: 'Event unavailable', PAUSED: 'Registration paused', NOT_OPEN: 'Registration not open', CLOSED: 'Registration closed', FULL: 'Event full' } satisfies Record<CommunityRegistrationAvailability, string>)[value]; }
  availabilityMessage(value: CommunityRegistrationAvailability, eventStatus: string | undefined): string {
    if (eventStatus === 'CANCELLED') return 'This event has been cancelled.';
    return ({
      FULL: 'This event is fully booked.',
      PAUSED: 'Registration is temporarily paused. Please check back later.',
      CLOSED: 'Registration for this event has closed.',
      NOT_OPEN: 'Registration is not open yet.',
      DISABLED: 'Registration is currently unavailable.',
      NOT_CONFIGURED: 'Registration is currently unavailable.',
      EVENT_UNAVAILABLE: 'Registration is currently unavailable.',
      AVAILABLE: 'Registration is currently unavailable.',
    } satisfies Record<CommunityRegistrationAvailability, string>)[value];
  }
  participationLabel(value: string): string { return ({ CONFIRMED: 'Going', PENDING_RECONFIRMATION: 'Reconfirmation required', CANCELLED: 'Cancelled', EXPIRED: 'Expired', NONE: 'Not registered' } as Record<string, string>)[value] ?? 'Participation recorded'; }
  ticketStatus(ticket: { status: string; effective_valid: boolean }, record: CommunityParticipationRecord): CommunityTicketStatus { return communityTicketStatus({ status: ticket.status, effectiveValid: ticket.effective_valid, reconfirmationRequired: record.reconfirmation_required, registrationLifecycle: record.registration_lifecycle, eventStatus: this.event()?.status }); }
  requiresReconfirmation(record: CommunityParticipationRecord): boolean { return record.reconfirmation_required && this.event()?.status !== 'CANCELLED'; }
  reconfirmationDeadline(): string { const record = this.participation()?.participation; const event = this.event(); return record?.reconfirmation_deadline && event ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone: event.timezone }).format(new Date(record.reconfirmation_deadline)) : ''; }
  joinErrorMessage(): string { return ({ already_registered: 'This Event already has a registration. Refresh the page to see the latest status.', authorization: 'Your Community session cannot register for this Event.', eligibility: 'You are not currently eligible to register for this Event.', availability: 'Registration is no longer available for this Event.', unavailable: 'This Event is no longer available.', stale: 'This participation changed elsewhere. Refresh to review the latest status.', expired: 'This reconfirmation deadline has passed. Refresh to review the latest status.', network: 'The Event action could not be completed. Check your connection and try again.', server: 'The Event action is temporarily unavailable. Please try again later.' } as Record<CommunityParticipationError, string>)[this.participationError() ?? 'server']; }
  attendanceVisibilityValue(): string { const value = this.attendanceVisibility(); return value === null ? 'default' : value ? 'true' : 'false'; }
  attendanceVisibilityLabel(): string { const value = this.attendanceVisibility(); return value === null ? 'Use my default preference' : value ? 'Show my attendance' : 'Hide my attendance'; }
  attendanceEffectiveLabel(): string { return this.attendanceEffectiveVisibility() ? 'Shown to eligible Community members' : 'Not currently shown'; }
  attendanceGlobalLabel(): string { return this.attendanceGlobalVisibility() ? 'Show my attendance' : 'Hide my attendance'; }
  attendanceVisibilityChanged(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.attendanceVisibility.set(value === 'default' ? null : value === 'true');
    this.attendanceVisibilityError.set('');
    this.attendanceVisibilityMessage.set('');
  }
  saveAttendanceVisibility(): void {
    const event = this.event();
    if (!event || this.attendanceVisibilityEventId() !== event.public_id || !this.attendanceVisibilityAvailable() || this.attendanceVisibilityLoading() || this.attendanceVisibilitySaving() || this.attendanceVisibility() === this.savedAttendanceVisibility()) return;
    const sequence = this.requestSequence;
    const epoch = this.auth.getAuthenticationEpoch();
    this.attendanceVisibilitySaving.set(true);
    this.attendanceVisibilityError.set('');
    this.attendanceVisibilityMessage.set('');
    this.api.updateEventAttendanceVisibility(event.public_id, this.attendanceVisibility()).subscribe({
      next: (response) => {
        if (sequence !== this.requestSequence || epoch !== this.auth.getAuthenticationEpoch() || this.event()?.public_id !== event.public_id) return;
        this.applyAttendanceVisibility(response, event.public_id);
        this.attendanceVisibilitySaving.set(false);
        this.attendanceVisibilityMessage.set('Your Event attendance preference has been saved.');
        this.attendeePreviewRefresh.update((value) => value + 1);
      },
      error: (error: CommunityApiError) => {
        if (error.status === 401) this.auth.clearCurrentUser();
        if (sequence !== this.requestSequence || epoch !== this.auth.getAuthenticationEpoch() || this.event()?.public_id !== event.public_id) return;
        this.attendanceVisibilitySaving.set(false);
        this.attendanceVisibilityError.set('We could not save your Event attendance preference. Please try again.');
      },
    });
  }
  private applyAttendanceVisibility(response: CommunityEventAttendanceVisibility, publicId: string): void {
    this.attendanceVisibility.set(response.attendance_visible);
    this.savedAttendanceVisibility.set(response.attendance_visible);
    this.attendanceGlobalVisibility.set(response.global_attendance_visible);
    this.attendanceEffectiveVisibility.set(response.effective_attendance_visible);
    this.attendanceVisibilityEventId.set(publicId);
    this.attendanceVisibilityAvailable.set(true);
  }
  private clearAttendanceVisibility(): void {
    this.attendanceVisibilitySubscription?.unsubscribe();
    this.attendanceVisibility.set(null);
    this.savedAttendanceVisibility.set(null);
    this.attendanceGlobalVisibility.set(null);
    this.attendanceEffectiveVisibility.set(null);
    this.attendanceVisibilityEventId.set(null);
    this.attendanceVisibilityAvailable.set(false);
    this.attendanceVisibilityLoading.set(false);
    this.attendanceVisibilitySaving.set(false);
    this.attendanceVisibilityError.set('');
    this.attendanceVisibilityMessage.set('');
  }
  private loadAttendanceVisibility(publicId: string, sequence: number, epoch: number): void {
    const record = this.participation()?.participation;
    if (!record || !['NATIVE', 'STAFF'].includes(record.registration_method)) {
      this.clearAttendanceVisibility();
      return;
    }
    this.attendanceVisibilitySubscription?.unsubscribe();
    this.attendanceVisibilityLoading.set(true);
    this.attendanceVisibilityEventId.set(publicId);
    this.attendanceVisibilityAvailable.set(false);
    this.attendanceVisibilityError.set('');
    this.attendanceVisibilityMessage.set('');
    this.attendanceVisibilitySubscription = this.api.getEventAttendanceVisibility(publicId).subscribe({
      next: (response) => {
        if (sequence !== this.requestSequence || epoch !== this.auth.getAuthenticationEpoch() || this.event()?.public_id !== publicId) return;
        this.applyAttendanceVisibility(response, publicId);
        this.attendanceVisibilityLoading.set(false);
      },
      error: (error: CommunityApiError) => {
        if (error.status === 401) this.auth.clearCurrentUser();
        if (sequence !== this.requestSequence || epoch !== this.auth.getAuthenticationEpoch() || this.event()?.public_id !== publicId) return;
        this.clearAttendanceVisibility();
        if (error.status !== 403 && error.status !== 404) this.attendanceVisibilityError.set('Attendance visibility settings are temporarily unavailable.');
      },
    });
  }
  joinEvent(): void { const event = this.event(); const sequence = this.requestSequence; const epoch = this.auth.getAuthenticationEpoch(); if (!event || this.participationSubmitting() || !this.participation()?.actions.can_join) return; this.participationSubmitting.set(true); this.participationError.set(null); this.participationMessage.set(''); this.api.joinEvent(event.public_id).subscribe({ next: (projection) => { if (sequence !== this.requestSequence || epoch !== this.auth.getAuthenticationEpoch() || this.event()?.public_id !== event.public_id) return; this.participation.set(projection); this.participationSubmitting.set(false); this.participationMessage.set('Your registration is confirmed. Confirmation email delivery is handled separately.'); this.loadAttendanceVisibility(event.public_id, sequence, epoch); }, error: (error: CommunityApiError) => { if (error.status === 401) this.auth.clearCurrentUser(); if (sequence !== this.requestSequence || epoch !== this.auth.getAuthenticationEpoch() || this.event()?.public_id !== event.public_id) return; this.participationSubmitting.set(false); this.participationError.set(classifyCommunityParticipationError(error)); } }); }
  cancelPrompt(): void { if (!this.participationSubmitting() && this.participation()?.actions.can_cancel) this.confirmingCancel.set(true); }
  dismissCancel(): void { if (!this.participationSubmitting()) this.confirmingCancel.set(false); }
  cancelParticipation(): void { const event = this.event(); if (event) this.runParticipationAction(() => this.api.cancelEventParticipation(event.public_id), 'Your registration was cancelled. Your ticket is no longer valid and the reserved place was released.'); }
  rejoinParticipation(): void { const event = this.event(); if (event) this.runParticipationAction(() => this.api.rejoinEventParticipation(event.public_id), 'You are going again. Your current ticket has been refreshed.'); }
  reconfirmParticipation(): void {
    const version = this.participation()?.participation?.reconfirmation_version;
    if (version === null || version === undefined) return;
    const event = this.event(); if (event) this.runParticipationAction(() => this.api.reconfirmEventParticipation(event.public_id, version), 'Your participation is reconfirmed and your current ticket is valid again.');
  }
  downloadCalendar(): void { const event = this.event(); if (!event || !this.canCalendar() || this.calendarLoading()) return; this.calendarSubscription?.unsubscribe(); this.calendarLoading.set(true); this.calendarError.set(false); const epoch = this.auth.getAuthenticationEpoch(); this.calendarSubscription = this.api.downloadEventCalendar(event.public_id).subscribe({ next: (blob) => { if (epoch !== this.auth.getAuthenticationEpoch() || this.event()?.public_id !== event.public_id) return; const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = `event-${event.public_id}.ics`; anchor.click(); URL.revokeObjectURL(url); this.calendarLoading.set(false); }, error: (error: CommunityApiError) => { if (error.status === 401) this.auth.clearCurrentUser(); if (epoch !== this.auth.getAuthenticationEpoch() || this.event()?.public_id !== event.public_id) return; this.calendarLoading.set(false); this.calendarError.set(true); } }); }

  private runParticipationAction(request: () => ReturnType<CommunityApiService['cancelEventParticipation']>, success: string): void { const event = this.event(); const sequence = this.requestSequence; const epoch = this.auth.getAuthenticationEpoch(); if (!event || this.participationSubmitting()) return; this.participationSubmitting.set(true); this.participationError.set(null); this.participationMessage.set(''); this.confirmingCancel.set(false); request().subscribe({ next: (projection) => { if (sequence !== this.requestSequence || epoch !== this.auth.getAuthenticationEpoch() || this.event()?.public_id !== event.public_id) return; this.participation.set(projection); this.participationSubmitting.set(false); this.participationMessage.set(success); this.loadAttendanceVisibility(event.public_id, sequence, epoch); }, error: (error: CommunityApiError) => { if (error.status === 401) this.auth.clearCurrentUser(); if (sequence !== this.requestSequence || epoch !== this.auth.getAuthenticationEpoch() || this.event()?.public_id !== event.public_id) return; this.participationSubmitting.set(false); this.participationError.set(classifyCommunityParticipationError(error)); } }); }
  private load(publicId: string | null): void { const sequence = ++this.requestSequence; this.requestSubscription?.unsubscribe(); this.participationSubscription?.unsubscribe(); this.calendarSubscription?.unsubscribe(); this.clearAttendanceVisibility(); this.event.set(null); this.participation.set(null); this.galleryIndex.set(0); this.loading.set(true); this.participationLoading.set(false); this.participationSubmitting.set(false); this.confirmingCancel.set(false); this.participationError.set(null); this.participationMessage.set(''); this.calendarLoading.set(false); this.calendarError.set(false); this.error.set(null); if (!publicId) { this.loading.set(false); this.error.set('unavailable'); return; } const epoch = this.auth.getAuthenticationEpoch(); this.requestSubscription = this.api.getEvent(publicId).subscribe({ next: (event) => { if (sequence !== this.requestSequence || epoch !== this.auth.getAuthenticationEpoch()) return; if (!isCommunityFullEventDetail(event)) { this.loading.set(false); this.error.set('contract'); return; } this.event.set(event); this.loading.set(false); this.loadParticipation(event.public_id, sequence, epoch); }, error: (error: CommunityApiError) => { if (error.status === 401) this.auth.clearCurrentUser(); if (sequence !== this.requestSequence || epoch !== this.auth.getAuthenticationEpoch()) return; this.loading.set(false); this.error.set(classifyCommunityEventDetailError(error.status)); } }); }
  private loadParticipation(publicId: string, sequence: number, epoch: number): void { this.participationLoading.set(true); this.participationSubscription = this.api.getEventParticipation(publicId).subscribe({ next: (projection) => { if (sequence !== this.requestSequence || epoch !== this.auth.getAuthenticationEpoch() || this.event()?.public_id !== publicId) return; this.participation.set(projection); this.participationLoading.set(false); this.loadAttendanceVisibility(publicId, sequence, epoch); }, error: (error: CommunityApiError) => { if (error.status === 401) this.auth.clearCurrentUser(); if (sequence !== this.requestSequence || epoch !== this.auth.getAuthenticationEpoch() || this.event()?.public_id !== publicId) return; this.participationLoading.set(false); this.clearAttendanceVisibility(); this.participationError.set(classifyCommunityParticipationError(error)); } }); }
  private async copyText(value: string): Promise<void> { if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) { await navigator.clipboard.writeText(value); return; } const textarea = document.createElement('textarea'); textarea.value = value; textarea.setAttribute('readonly', ''); textarea.style.position = 'fixed'; textarea.style.opacity = '0'; document.body.appendChild(textarea); textarea.select(); const copied = document.execCommand('copy'); textarea.remove(); if (!copied) throw new Error('copy failed'); }
  private humanizeStatus(value: string): string { return value.toLowerCase().replace(/_/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase()); }
}
