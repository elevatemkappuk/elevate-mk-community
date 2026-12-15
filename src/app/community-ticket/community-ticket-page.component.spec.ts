import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';

import { CommunityApiService } from '../api/community-api.service';
import { CommunityAuthService } from '../api/community-auth.service';
import { CommunityTicketPageComponent } from './community-ticket-page.component';

const ticket = {
  event: { public_id: 'event-1', name: 'Community Event', start_at: '2026-12-20T10:00:00Z', end_at: null, timezone: 'Europe/London', format: 'IN_PERSON', location: 'Milton Keynes', status: 'SCHEDULED', lifecycle: 'upcoming' },
  participation: { status: 'REGISTERED', registration_lifecycle: 'CONFIRMED', registration_method: 'STAFF', reconfirmation_required: false, reconfirmation_deadline: null, reconfirmation_version: null },
  ticket: { reference: 'ticket-1', status: 'ISSUED', effective_valid: true },
};
const actions = { can_join: false, can_cancel: true, can_rejoin: false, can_reconfirm: false, can_view_ticket: true, can_download_ticket: true, can_resend: true };

describe('CommunityTicketPageComponent', () => {
  function setup(ticketResponse = of(ticket), qrResponse = of(new Blob(['qr'], { type: 'image/png' }))) {
    const epoch$ = new Subject<number>();
    const api = {
      getEventTicket: vi.fn(() => ticketResponse),
      getEventParticipation: vi.fn(() => of({ event: ticket.event, participation_state: 'CONFIRMED', participation: { ...ticket.participation, ticket: ticket.ticket }, registration: { availability: 'DISABLED' }, actions })),
      getEventTicketQr: vi.fn(() => qrResponse),
      downloadEventTicket: vi.fn(() => of(new Blob(['pdf'], { type: 'application/pdf' }))),
      resendEventTicket: vi.fn(() => of({ detail: 'queued', code: 'ticket_resend_queued' as const })),
      cancelEventParticipation: vi.fn(() => of({ event: ticket.event, participation_state: 'CANCELLED', participation: { ...ticket.participation, registration_lifecycle: 'CANCELLED', ticket: { ...ticket.ticket, effective_valid: false } }, registration: { availability: 'DISABLED' }, actions: { ...actions, can_cancel: false, can_view_ticket: false } })),
      rejoinEventParticipation: vi.fn(() => of({ event: ticket.event, participation_state: 'CONFIRMED', participation: { ...ticket.participation, ticket: ticket.ticket }, registration: { availability: 'AVAILABLE' }, actions })),
      reconfirmEventParticipation: vi.fn(() => of({ event: ticket.event, participation_state: 'CONFIRMED', participation: { ...ticket.participation, reconfirmation_required: false, reconfirmation_version: null, ticket: ticket.ticket }, registration: { availability: 'DISABLED' }, actions })),
    };
    const auth = { authenticationEpoch$: epoch$.asObservable(), getAuthenticationEpoch: vi.fn(() => 0), clearCurrentUser: vi.fn(), bootstrapCsrf: vi.fn(() => of(void 0)), logout: vi.fn(() => of(void 0)) };
    TestBed.configureTestingModule({ imports: [CommunityTicketPageComponent], providers: [
      { provide: CommunityApiService, useValue: api }, { provide: CommunityAuthService, useValue: auth },
      provideRouter([]), { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'event-1' } } } },
    ] });
    const fixture = TestBed.createComponent(CommunityTicketPageComponent);
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance, api, epoch$ };
  }

  it('loads the ticket and secure QR using the Event public UUID', () => {
    const { fixture, api } = setup();
    expect(api.getEventTicket).toHaveBeenCalledWith('event-1');
    expect(api.getEventTicketQr).toHaveBeenCalledWith('event-1');
    expect(fixture.nativeElement.textContent).toContain('Community Event');
    expect(fixture.nativeElement.querySelector('img[alt*="Secure QR"]')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Valid');
    expect(fixture.nativeElement.querySelector('.community-status-badge--valid')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.ticket-actions .community-primary-action')).not.toBeNull();
  });

  it('downloads a PDF and revokes the temporary object URL', () => {
    const { component } = setup();
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:pdf');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    component.downloadPdf();
    expect(click).toHaveBeenCalled();
    expect(revoke).toHaveBeenCalledWith('blob:pdf');
    create.mockRestore(); revoke.mockRestore(); click.mockRestore();
  });

  it('requests resend once and reports queued rather than delivered', () => {
    const response$ = new Subject<{ detail: string; code: 'ticket_resend_queued' }>();
    const { component, api, fixture } = setup();
    api.resendEventTicket.mockReturnValue(response$.asObservable());
    component.resend();
    component.resend();
    response$.next({ detail: 'queued', code: 'ticket_resend_queued' });
    fixture.detectChanges();
    expect(api.resendEventTicket).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.textContent).toContain('requested');
    expect(fixture.nativeElement.textContent).toContain('not been confirmed as delivered');
  });

  it('disables protected actions for an invalid ticket', () => {
    const invalid = { ...ticket, ticket: { ...ticket.ticket, status: 'REVOKED', effective_valid: false } };
    const { fixture } = setup(of(invalid));
    expect(fixture.nativeElement.textContent).toContain('Ticket access is unavailable');
    expect(fixture.nativeElement.querySelector('.ticket-actions button')?.hasAttribute('disabled')).toBe(true);
  });

  it('clears ticket and QR state when authentication changes or a response arrives late', () => {
    const response$ = new Subject<typeof ticket>();
    const { component, fixture, epoch$ } = setup(response$);
    epoch$.next(1);
    response$.next(ticket);
    fixture.detectChanges();
    expect(component.ticket()).toBeNull();
    expect(component.qrUrl()).toBeNull();
  });

  it('shows rate-limit feedback', () => {
    const { component, fixture, api } = setup();
    api.resendEventTicket.mockReturnValue(throwError(() => ({ status: 429, body: { code: 'ticket_resend_rate_limited' } })));
    component.resend();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('requested recently');
  });

  it('exposes lifecycle actions from the backend projection and submits its version unchanged', () => {
    const { component, api } = setup();
    component.ticket.set({ ...ticket, participation: { ...ticket.participation, reconfirmation_required: true, reconfirmation_version: 4 } } as never);
    component.actions.set({ ...actions, can_reconfirm: true });
    component.reconfirmParticipation();
    expect(api.reconfirmEventParticipation).toHaveBeenCalledWith('event-1', 4);
  });
});
