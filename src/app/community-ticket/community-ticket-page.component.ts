import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription, forkJoin } from 'rxjs';

import { CommunityApiService, CommunityParticipationActions, CommunityTicketProjection } from '../api/community-api.service';
import { CommunityApiError, CommunityAuthService } from '../api/community-auth.service';
import { CommunityHeaderComponent } from '../shared/ui/community-header/community-header.component';
import { communityTicketStatus, CommunityTicketStatus } from '../shared/ui/community-ticket-status';

type TicketError = 'authorization' | 'unavailable' | 'rate_limited' | 'network' | 'server' | 'stale' | 'expired';

@Component({
  selector: 'app-community-ticket-page',
  imports: [CommunityHeaderComponent, RouterLink],
  templateUrl: './community-ticket-page.component.html',
  styleUrl: './community-ticket-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommunityTicketPageComponent implements OnInit, OnDestroy {
  private readonly api = inject(CommunityApiService);
  private readonly auth = inject(CommunityAuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private requestSubscription?: Subscription;
  private qrSubscription?: Subscription;
  private resendSubscription?: Subscription;
  private authEpochSubscription?: Subscription;
  private requestSequence = 0;
  private qrObjectUrl: string | null = null;
  private pdfObjectUrl: string | null = null;

  readonly ticket = signal<CommunityTicketProjection | null>(null);
  readonly actions = signal<CommunityParticipationActions | null>(null);
  readonly qrUrl = signal<string | null>(null);
  readonly loading = signal(true);
  readonly qrLoading = signal(false);
  readonly downloading = signal(false);
  readonly resending = signal(false);
  readonly error = signal<TicketError | null>(null);
  readonly message = signal('');
  readonly signingOut = signal(false);
  readonly actionBusy = signal<string | null>(null);
  readonly confirmingCancel = signal(false);

  ngOnInit(): void {
    this.authEpochSubscription = this.auth.authenticationEpoch$.subscribe(() => {
      this.clearProtectedState();
      this.error.set('authorization');
    });
    this.load(this.route.snapshot.paramMap.get('eventId'));
  }

  ngOnDestroy(): void {
    this.clearProtectedState();
    this.authEpochSubscription?.unsubscribe();
  }

  signOut(): void {
    if (this.signingOut()) return;
    this.clearProtectedState();
    this.signingOut.set(true);
    this.auth.logout().subscribe({ next: () => void this.router.navigateByUrl('/join'), error: () => this.signingOut.set(false) });
  }

  dateLabel(): string { const event = this.ticket()?.event; return event ? new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: event.timezone }).format(new Date(event.start_at)) : ''; }
  timeLabel(): string { const event = this.ticket()?.event; return event ? new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: event.timezone }).format(new Date(event.start_at)) : ''; }
  ticketStatus(): CommunityTicketStatus { const current = this.ticket(); return communityTicketStatus({ status: current?.ticket.status ?? '', effectiveValid: current?.ticket.effective_valid === true, reconfirmationRequired: current?.participation.reconfirmation_required, registrationLifecycle: current?.participation.registration_lifecycle, eventStatus: current?.event.status }); }
  resendErrorMessage(): string { return ({ authorization: 'Your Community session cannot access this ticket.', unavailable: 'This ticket is no longer available.', rate_limited: 'Ticket delivery was requested recently. Please try again later.', stale: 'This participation changed elsewhere. Refresh to review the latest status.', expired: 'This reconfirmation deadline has passed. Refresh to review the latest status.', network: 'The ticket action could not be completed. Check your connection and try again.', server: 'The ticket service is temporarily unavailable. Please try again later.' } as Record<TicketError, string>)[this.error() ?? 'server']; }
  isActionable(): boolean { return Boolean(this.ticket()?.ticket.effective_valid && this.actions()?.can_view_ticket); }
  reconfirmationRequired(): boolean { const current = this.ticket(); return current?.event.status !== 'CANCELLED' && (current?.participation.reconfirmation_required ?? false); }
  reconfirmationDeadline(): string { const value = this.ticket()?.participation.reconfirmation_deadline; const event = this.ticket()?.event; return value && event ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone: event.timezone }).format(new Date(value)) : ''; }
  cancelPrompt(): void { if (!this.actionBusy() && this.actions()?.can_cancel) this.confirmingCancel.set(true); }
  dismissCancel(): void { if (!this.actionBusy()) this.confirmingCancel.set(false); }
  cancelParticipation(): void { this.runAction('cancel', () => this.api.cancelEventParticipation(this.ticket()!.event.public_id)); }
  rejoinParticipation(): void { this.runAction('rejoin', () => this.api.rejoinEventParticipation(this.ticket()!.event.public_id)); }
  reconfirmParticipation(): void { const version = this.ticket()?.participation.reconfirmation_version; if (version === null || version === undefined) return; this.runAction('reconfirm', () => this.api.reconfirmEventParticipation(this.ticket()!.event.public_id, version)); }

  downloadPdf(): void {
    const eventId = this.ticket()?.event.public_id;
    const sequence = this.requestSequence;
    const epoch = this.auth.getAuthenticationEpoch();
    if (!eventId || !this.isActionable() || this.downloading()) return;
    this.downloading.set(true);
    this.api.downloadEventTicket(eventId).subscribe({
      next: (blob) => {
        if (!this.isCurrent(sequence, epoch, eventId)) return;
        this.pdfObjectUrl = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = this.pdfObjectUrl;
        anchor.download = `${this.safeFilename(this.ticket()?.event.name ?? 'event')}-ticket.pdf`;
        anchor.click();
        this.revokePdfUrl();
        this.downloading.set(false);
      },
      error: (error: CommunityApiError) => { if (error.status === 401) this.auth.clearCurrentUser(); if (!this.isCurrent(sequence, epoch, eventId)) return; this.downloading.set(false); this.error.set(this.classifyError(error)); },
    });
  }

  resend(): void {
    const eventId = this.ticket()?.event.public_id;
    const sequence = this.requestSequence;
    const epoch = this.auth.getAuthenticationEpoch();
    if (!eventId || !this.isActionable() || !this.actions()?.can_resend || this.resending()) return;
    this.resending.set(true);
    this.message.set('');
    this.error.set(null);
    this.resendSubscription?.unsubscribe();
    this.resendSubscription = this.api.resendEventTicket(eventId).subscribe({
      next: () => { if (!this.isCurrent(sequence, epoch, eventId)) return; this.resending.set(false); this.message.set('Ticket delivery has been requested. It has not been confirmed as delivered.'); },
      error: (error: CommunityApiError) => { if (error.status === 401) this.auth.clearCurrentUser(); if (!this.isCurrent(sequence, epoch, eventId)) return; this.resending.set(false); this.error.set(this.classifyError(error)); },
    });
  }

  private runAction(action: 'cancel' | 'rejoin' | 'reconfirm', request: () => ReturnType<CommunityApiService['cancelEventParticipation']>): void {
    const current = this.ticket();
    const eventId = current?.event.public_id;
    if (!eventId || this.actionBusy()) return;
    this.actionBusy.set(action);
    this.error.set(null);
    this.confirmingCancel.set(false);
    const sequence = this.requestSequence;
    const epoch = this.auth.getAuthenticationEpoch();
    request().subscribe({
      next: () => { if (sequence !== this.requestSequence || epoch !== this.auth.getAuthenticationEpoch()) return; this.load(eventId); },
      error: (error: CommunityApiError) => { if (error.status === 401) this.auth.clearCurrentUser(); if (sequence !== this.requestSequence || epoch !== this.auth.getAuthenticationEpoch()) return; this.actionBusy.set(null); this.error.set(this.classifyError(error)); },
    });
  }

  private load(eventId: string | null): void {
    const sequence = ++this.requestSequence;
    const epoch = this.auth.getAuthenticationEpoch();
    this.clearProtectedState(false);
    this.loading.set(true);
    if (!eventId) { this.loading.set(false); this.error.set('unavailable'); return; }
    this.requestSubscription = forkJoin({ ticket: this.api.getEventTicket(eventId), participation: this.api.getEventParticipation(eventId) }).subscribe({
      next: ({ ticket, participation }) => {
        if (!this.isCurrent(sequence, epoch, eventId)) return;
        this.ticket.set(ticket);
        this.actions.set(participation.actions);
        this.loading.set(false);
        if (ticket.ticket.effective_valid && participation.actions.can_view_ticket) this.loadQr(eventId, sequence, epoch);
      },
      error: (error: CommunityApiError) => { if (error.status === 401) this.auth.clearCurrentUser(); if (!this.isCurrent(sequence, epoch, eventId)) return; this.loading.set(false); this.error.set(this.classifyError(error)); },
    });
  }

  private loadQr(eventId: string, sequence: number, epoch: number): void {
    this.qrLoading.set(true);
    this.qrSubscription = this.api.getEventTicketQr(eventId).subscribe({
      next: (blob) => { if (!this.isCurrent(sequence, epoch, eventId)) return; this.revokeQrUrl(); this.qrObjectUrl = URL.createObjectURL(blob); this.qrUrl.set(this.qrObjectUrl); this.qrLoading.set(false); },
      error: (error: CommunityApiError) => { if (error.status === 401) this.auth.clearCurrentUser(); if (!this.isCurrent(sequence, epoch, eventId)) return; this.qrLoading.set(false); this.error.set(this.classifyError(error)); },
    });
  }

  private clearProtectedState(invalidate = true): void {
    this.requestSequence += invalidate ? 1 : 0;
    this.requestSubscription?.unsubscribe();
    this.qrSubscription?.unsubscribe();
    this.resendSubscription?.unsubscribe();
    this.revokeQrUrl();
    this.revokePdfUrl();
    this.ticket.set(null);
    this.actions.set(null);
    this.qrUrl.set(null);
    this.loading.set(false);
    this.qrLoading.set(false);
    this.downloading.set(false);
    this.resending.set(false);
    this.actionBusy.set(null);
    this.confirmingCancel.set(false);
    this.message.set('');
  }

  private revokeQrUrl(): void { if (this.qrObjectUrl) URL.revokeObjectURL(this.qrObjectUrl); this.qrObjectUrl = null; }
  private revokePdfUrl(): void { if (this.pdfObjectUrl) URL.revokeObjectURL(this.pdfObjectUrl); this.pdfObjectUrl = null; }
  private isCurrent(sequence: number, epoch: number, eventId: string): boolean { return sequence === this.requestSequence && epoch === this.auth.getAuthenticationEpoch() && (!this.ticket() || this.ticket()?.event.public_id === eventId); }
  private classifyError(error: CommunityApiError): TicketError { const code = typeof error.body === 'object' && error.body !== null && 'code' in error.body ? String((error.body as { code?: unknown }).code) : ''; if (code === 'stale_reconfirmation' || code === 'stale_participation') return 'stale'; if (code === 'reconfirmation_expired') return 'expired'; if (error.status === 401 || error.status === 403) return 'authorization'; if (error.status === 404 || error.status === 409) return 'unavailable'; if (error.status === 429) return 'rate_limited'; if (error.status === 0) return 'network'; return 'server'; }
  private safeFilename(value: string): string { return value.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase().slice(0, 70) || 'event'; }
}
