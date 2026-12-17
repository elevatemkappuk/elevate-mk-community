import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';

import { CommunityApiService, CommunityEventDetail } from '../api/community-api.service';
import { CommunityAuthService } from '../api/community-auth.service';
import { CommunityEventDetailPageComponent, canonicalCommunityEventUrl, classifyCommunityEventDetailError } from './community-event-detail-page.component';

const detail: CommunityEventDetail = {
  public_id: 'event-1', slug: 'event-1', name: 'Event', short_description: 'Summary',
  description_html: '<p>Details</p>', start_at: '2026-12-12T10:00:00Z', end_at: null,
  timezone: 'Europe/London', format: 'IN_PERSON', location_name: 'Milton Keynes', category: null,
  status: 'SCHEDULED', lifecycle: 'upcoming', media: [{ public_id: 'media-1', purpose: 'COVER', media_kind: 'IMAGE', preview_url: 'https://media.example/one' }],
  speakers: [], sponsors: [], agenda: null, venue_details: null, series: null, online: null,
  canonical_url: 'https://community.example/community/events/event-1/',
};

describe('classifyCommunityEventDetailError', () => {
  it('keeps server failures distinct from unavailable or authorization states', () => {
    expect(classifyCommunityEventDetailError(500)).toBe('server');
    expect(classifyCommunityEventDetailError(0)).toBe('server');
    expect(classifyCommunityEventDetailError(404)).toBe('unavailable');
    expect(classifyCommunityEventDetailError(403)).toBe('authorization');
  });
});

describe('CommunityEventDetailPageComponent', () => {
  const noParticipation = { event: { public_id: 'event-1', name: 'Event', start_at: detail.start_at, end_at: detail.end_at, timezone: detail.timezone, format: detail.format, location: 'Milton Keynes', status: 'SCHEDULED', lifecycle: 'upcoming' }, participation_state: 'NONE', participation: null, registration: { availability: 'AVAILABLE' }, actions: { can_join: true, can_cancel: false, can_rejoin: false, can_reconfirm: false, can_view_ticket: false, can_download_ticket: false, can_resend: false } };

  function setup(response$: Observable<unknown> = of(detail), calendarResponse: Observable<Blob> = throwError(() => ({ status: 500, body: null })), participationResponse$: Observable<unknown> = of(noParticipation), attendanceResponse$: Observable<unknown> = of({ attendance_visible: null, global_attendance_visible: true, effective_attendance_visible: true })) {
    const epoch$ = new Subject<number>();
    const api = {
      getEvent: vi.fn((_publicId?: string) => response$),
      getEventAttendeePreview: vi.fn(() => of({ discovery_enabled: true, confirmed_count: 2, community_confirmed_count: 1, attendees: [], has_more: false })),
      getEventParticipation: vi.fn(() => participationResponse$),
      getEventAttendanceVisibility: vi.fn((_publicId?: string) => attendanceResponse$),
      updateEventAttendanceVisibility: vi.fn(() => of({ attendance_visible: null, global_attendance_visible: true, effective_attendance_visible: true })),
      joinEvent: vi.fn(() => of({ ...noParticipation, participation_state: 'CONFIRMED', actions: { ...noParticipation.actions, can_join: false, can_view_ticket: true }, participation: { status: 'REGISTERED', registration_lifecycle: 'CONFIRMED', registration_method: 'NATIVE', reconfirmation_required: false, reconfirmation_deadline: null, reconfirmation_version: null, ticket: { reference: 'ticket-1', status: 'ISSUED', effective_valid: true } } })),
      cancelEventParticipation: vi.fn(() => of(noParticipation)),
      rejoinEventParticipation: vi.fn(() => of(noParticipation)),
      reconfirmEventParticipation: vi.fn(() => of(noParticipation)),
      downloadEventCalendar: vi.fn(() => calendarResponse),
    };
    const auth = {
      authenticationEpoch$: epoch$.asObservable(),
      getAuthenticationEpoch: vi.fn(() => 0),
      clearCurrentUser: vi.fn(),
      logout: vi.fn(() => of(void 0)),
    };
    TestBed.configureTestingModule({
      imports: [CommunityEventDetailPageComponent],
      providers: [
        { provide: CommunityApiService, useValue: api },
        { provide: CommunityAuthService, useValue: auth },
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: of({ get: (key: string) => key === 'eventId' ? 'event-1' : null }), snapshot: { paramMap: { get: () => 'event-1' } } } },
      ],
    });
    const fixture = TestBed.createComponent(CommunityEventDetailPageComponent);
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance, api, auth, epoch$ };
  }

  it('allows only HTTPS external navigation targets', () => {
    const { component } = setup();

    expect(component.safeExternalUrl('https://example.test/info')).toBe('https://example.test/info');
    expect(component.safeExternalUrl('http://example.test/info')).toBeNull();
    expect(component.safeExternalUrl('javascript:alert(1)')).toBeNull();
  });

  it('rejects an unexpected promotional-only response without rendering restricted content', () => {
    const { component, fixture } = setup(of({ ...detail, description_html: undefined, speakers: undefined, sponsors: undefined, media: undefined, membership_required: true } as CommunityEventDetail));
    expect(component.event()).toBeNull();
    expect(component.error()).toBe('contract');
    expect(fixture.nativeElement.querySelector('.event-detail-hero')).toBeNull();
  });

  it('clears protected media and detail state when the authentication epoch changes', () => {
    const { component, fixture, epoch$ } = setup();
    expect(component.event()?.media?.[0].preview_url).toBe('https://media.example/one');
    expect(fixture.nativeElement.querySelector('.event-detail-cover')).not.toBeNull();
    epoch$.next(1);
    fixture.detectChanges();
    expect(component.event()).toBeNull();
    expect(component.error()).toBe('authorization');
    expect(fixture.nativeElement.querySelector('.event-detail-cover')).toBeNull();
  });

  it('reports calendar failures without converting them into authorization loss', () => {
    const { component } = setup();
    component.downloadCalendar();
    expect(component.calendarError()).toBe(true);
  });

  it('downloads the calendar through the event contract and revokes the object URL', () => {
    const { component, api } = setup(of(detail), of(new Blob(['BEGIN:VCALENDAR'], { type: 'text/calendar' })));
    const createObjectUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:event-calendar');
    const revokeObjectUrl = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    component.downloadCalendar();

    expect(api.downloadEventCalendar).toHaveBeenCalledWith('event-1');
    expect(click).toHaveBeenCalled();
    expect(revokeObjectUrl).toHaveBeenCalledWith('blob:event-calendar');
    expect(component.calendarLoading()).toBe(false);
    createObjectUrl.mockRestore();
    revokeObjectUrl.mockRestore();
    click.mockRestore();
  });

  it('loads participation with the Event public UUID and shows Join only when authorized', () => {
    const { component, fixture, api } = setup();
    expect(api.getEventParticipation).toHaveBeenCalledWith('event-1');
    expect(fixture.nativeElement.querySelector('.event-join-row button:not([disabled])')?.textContent).toContain('Join Event');
    expect(fixture.nativeElement.textContent).not.toContain('capacity');
    expect(component.participation()?.actions.can_join).toBe(true);
  });

  it('loads the nullable Event attendance preference only for native participation', () => {
    const registered = { ...noParticipation, participation_state: 'CONFIRMED', participation: { status: 'REGISTERED', registration_lifecycle: 'CONFIRMED', registration_method: 'NATIVE', reconfirmation_required: false, reconfirmation_deadline: null, reconfirmation_version: null, ticket: { reference: 'ticket-1', status: 'ISSUED', effective_valid: true } }, actions: { ...noParticipation.actions, can_join: false, can_cancel: true } };
    const { component, api, fixture } = setup(of(detail), throwError(() => ({ status: 500, body: null })), of(registered));
    fixture.detectChanges();
    expect(api.getEventAttendanceVisibility).toHaveBeenCalledWith('event-1');
    expect(component.attendanceVisibility()).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Use my default preference');
    expect(fixture.nativeElement.textContent).toContain('Other privacy conditions may affect whether it is visible.');
  });

  it('saves a per-Event attendance preference once and refreshes attendee discovery', () => {
    const registered = { ...noParticipation, participation_state: 'CONFIRMED', participation: { status: 'REGISTERED', registration_lifecycle: 'CONFIRMED', registration_method: 'STAFF', reconfirmation_required: false, reconfirmation_deadline: null, reconfirmation_version: null, ticket: { reference: 'ticket-1', status: 'ISSUED', effective_valid: true } }, actions: { ...noParticipation.actions, can_join: false } };
    const { component, api } = setup(of(detail), throwError(() => ({ status: 500, body: null })), of(registered));
    component.attendanceVisibility.set(false);
    component.saveAttendanceVisibility();
    component.saveAttendanceVisibility();
    expect(api.updateEventAttendanceVisibility).toHaveBeenCalledOnce();
    expect(api.updateEventAttendanceVisibility).toHaveBeenCalledWith('event-1', false);
    expect(component.attendanceVisibilityMessage()).toContain('saved');
    expect(component.attendeePreviewRefresh()).toBe(1);
  });

  it('does not save an Event preference before the current Event preference has loaded', () => {
    const attendanceResponse$ = new Subject<unknown>();
    const registered = { ...noParticipation, participation_state: 'CONFIRMED', participation: { status: 'REGISTERED', registration_lifecycle: 'CONFIRMED', registration_method: 'NATIVE', reconfirmation_required: false, reconfirmation_deadline: null, reconfirmation_version: null, ticket: { reference: 'ticket-1', status: 'ISSUED', effective_valid: true } }, actions: { ...noParticipation.actions, can_join: false } };
    const { component, api } = setup(of(detail), throwError(() => ({ status: 500, body: null })), of(registered), attendanceResponse$);

    component.attendanceVisibility.set(false);
    component.saveAttendanceVisibility();

    expect(api.updateEventAttendanceVisibility).not.toHaveBeenCalled();
    expect(component.attendanceVisibilityLoading()).toBe(true);
  });

  it('clears preference state during rapid Event navigation and ignores the old response', () => {
    const firstPreference$ = new Subject<unknown>();
    const secondPreference$ = new Subject<unknown>();
    const registered = { ...noParticipation, participation_state: 'CONFIRMED', participation: { status: 'REGISTERED', registration_lifecycle: 'CONFIRMED', registration_method: 'STAFF', reconfirmation_required: false, reconfirmation_deadline: null, reconfirmation_version: null, ticket: { reference: 'ticket-1', status: 'ISSUED', effective_valid: true } }, actions: { ...noParticipation.actions, can_join: false } };
    const eventTwo = { ...detail, public_id: 'event-2', slug: 'event-2', canonical_url: 'https://community.example/community/events/event-2/' };
    const { component, api } = setup(of(detail), throwError(() => ({ status: 500, body: null })), of(registered), firstPreference$);
    api.getEvent.mockImplementation((publicId?: string) => of(publicId === 'event-2' ? eventTwo : detail));
    api.getEventAttendanceVisibility.mockImplementation((publicId?: string) => publicId === 'event-2' ? secondPreference$ : firstPreference$);

    (component as unknown as { load: (publicId: string) => void }).load('event-2');
    expect(component.attendanceVisibilityAvailable()).toBe(false);
    firstPreference$.next({ attendance_visible: false, global_attendance_visible: false, effective_attendance_visible: false });
    expect(component.attendanceVisibilityAvailable()).toBe(false);
    secondPreference$.next({ attendance_visible: true, global_attendance_visible: false, effective_attendance_visible: true });

    expect(component.attendanceVisibilityEventId()).toBe('event-2');
    expect(component.attendanceVisibility()).toBe(true);
    expect(component.event()?.public_id).toBe('event-2');
  });

  it('loads the attendee preview with the Event public UUID', () => {
    const { fixture, api } = setup();
    fixture.detectChanges();
    expect(api.getEventAttendeePreview).toHaveBeenCalledWith('event-1');
    expect(fixture.nativeElement.textContent).toContain("Who's going");
  });

  it('submits Join once and only shows Going after the authoritative response', () => {
    const { component, fixture, api } = setup();
    component.joinEvent();
    component.joinEvent();
    fixture.detectChanges();
    expect(api.joinEvent).toHaveBeenCalledTimes(1);
    expect(component.participation()?.participation_state).toBe('CONFIRMED');
    expect(fixture.nativeElement.textContent).toContain('Going');
    expect(fixture.nativeElement.textContent).toContain('Ticket: Valid');
    expect(fixture.nativeElement.querySelector('.community-status-badge--valid')).not.toBeNull();
    expect((fixture.nativeElement.textContent.match(/Going/g) ?? []).length).toBe(1);
    expect(fixture.nativeElement.querySelector('.event-ticket-link')?.classList.contains('community-secondary-action')).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('handled separately');
  });

  it('shows a manual-refresh message for an already registered conflict', () => {
    const conflict = throwError(() => ({ status: 409, body: { code: 'already_registered' } }));
    const { component, fixture } = setup(of(detail), throwError(() => ({ status: 500, body: null })), of(noParticipation));
    const api = TestBed.inject(CommunityApiService) as unknown as { joinEvent: ReturnType<typeof vi.fn> };
    api.joinEvent.mockReturnValue(conflict);
    component.joinEvent();
    fixture.detectChanges();
    expect(component.participationError()).toBe('already_registered');
    expect(fixture.nativeElement.textContent).toContain('Refresh the page');
  });

  it('renders confirmed ticket and reconfirmation state without exposing credentials', () => {
    const projection = { ...noParticipation, participation_state: 'PENDING_RECONFIRMATION', participation: { status: 'REGISTERED', registration_lifecycle: 'PENDING_RECONFIRMATION', registration_method: 'STAFF', reconfirmation_required: true, reconfirmation_deadline: '2026-12-13T12:00:00Z', ticket: { reference: 'ticket-1', status: 'ISSUED', effective_valid: false } }, actions: { ...noParticipation.actions, can_join: false } };
    const { fixture } = setup(of(detail), throwError(() => ({ status: 500, body: null })), of(projection));
    expect(fixture.nativeElement.textContent).toContain('Reconfirmation required');
    expect(fixture.nativeElement.textContent).toContain('Please reconfirm by');
    expect(fixture.nativeElement.textContent).not.toContain('credential');
  });

  it('does not let a late participation response repopulate protected state after auth changes', () => {
    const participation$ = new Subject<unknown>();
    const { component, fixture, epoch$ } = setup(of(detail), throwError(() => ({ status: 500, body: null })), participation$);
    epoch$.next(1);
    participation$.next(noParticipation);
    fixture.detectChanges();
    expect(component.participation()).toBeNull();
    expect(fixture.nativeElement.querySelector('.event-participation')).toBeNull();
  });

  it('hides Join when the backend reports native registration disabled', () => {
    const disabled = { ...noParticipation, registration: { availability: 'DISABLED' }, actions: { ...noParticipation.actions, can_join: false } };
    const { fixture } = setup(of(detail), throwError(() => ({ status: 500, body: null })), of(disabled));
    expect(fixture.nativeElement.textContent).toContain('Registration unavailable');
    expect(fixture.nativeElement.textContent).not.toContain('Join Event');
  });

  it('uses the paused registration message without changing availability rules', () => {
    const paused = { ...noParticipation, registration: { availability: 'PAUSED' }, actions: { ...noParticipation.actions, can_join: false } };
    const { fixture } = setup(of(detail), throwError(() => ({ status: 500, body: null })), of(paused));
    expect(fixture.nativeElement.textContent).toContain('Registration paused');
    expect(fixture.nativeElement.textContent).toContain('Registration is temporarily paused. Please check back later.');
    expect(fixture.nativeElement.textContent).not.toContain('informational only');
    expect(fixture.nativeElement.textContent).not.toContain('Join Event');
  });

  it('uses member-friendly messages for each unavailable registration state', () => {
    const { component } = setup();
    expect(component.availabilityMessage('FULL', 'SCHEDULED')).toBe('This event is fully booked.');
    expect(component.availabilityMessage('PAUSED', 'SCHEDULED')).toBe('Registration is temporarily paused. Please check back later.');
    expect(component.availabilityMessage('CLOSED', 'SCHEDULED')).toBe('Registration for this event has closed.');
    expect(component.availabilityMessage('NOT_OPEN', 'SCHEDULED')).toBe('Registration is not open yet.');
    expect(component.availabilityMessage('EVENT_UNAVAILABLE', 'CANCELLED')).toBe('This event has been cancelled.');
    expect(component.availabilityMessage('DISABLED', 'SCHEDULED')).toBe('Registration is currently unavailable.');
  });

  it('requires cancellation confirmation and submits the authoritative reconfirmation version', () => {
    const { component, fixture, api } = setup();
    component.participation.set({ ...noParticipation, participation_state: 'PENDING_RECONFIRMATION', participation: { status: 'REGISTERED', registration_lifecycle: 'PENDING_RECONFIRMATION', registration_method: 'STAFF', reconfirmation_required: true, reconfirmation_deadline: '2026-12-13T12:00:00Z', reconfirmation_version: 9, ticket: { reference: 'ticket-1', status: 'ISSUED', effective_valid: false } }, actions: { ...noParticipation.actions, can_join: false, can_cancel: true, can_reconfirm: true } } as never);
    component.cancelPrompt();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('release your reserved place');
    component.dismissCancel();
    component.reconfirmParticipation();
    expect(api.reconfirmEventParticipation).toHaveBeenCalledWith('event-1', 9);
  });

  it('uses the shared action styling for cancellation controls', () => {
    const projection = { ...noParticipation, participation_state: 'CONFIRMED', participation: { status: 'REGISTERED', registration_lifecycle: 'CONFIRMED', registration_method: 'NATIVE', reconfirmation_required: false, reconfirmation_deadline: null, reconfirmation_version: null, ticket: { reference: 'ticket-1', status: 'ISSUED', effective_valid: true } }, actions: { ...noParticipation.actions, can_join: false, can_cancel: true } };
    const { fixture } = setup(of(detail), throwError(() => ({ status: 500, body: null })), of(projection));
    expect(fixture.nativeElement.querySelector('button.event-participation-action--destructive')?.classList.contains('community-secondary-action')).toBe(true);
  });

  it('does not invent a canonical URL when the backend omits one', async () => {
    const { component } = setup(of({ ...detail, canonical_url: null }));

    expect(component.canonicalUrl()).toBeNull();
    await component.share();
    expect(component.shareMessage()).toBe('Sharing is unavailable for this Event.');
  });

  it('shares the backend canonical URL when the contract provides one', async () => {
    const { component } = setup();
    const share = vi.fn(() => Promise.resolve());
    const previous = Object.getOwnPropertyDescriptor(navigator, 'share');
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });

    try {
      await component.share();
      expect(share).toHaveBeenCalledWith({ title: 'Event', url: detail.canonical_url });
    } finally {
      if (previous) Object.defineProperty(navigator, 'share', previous);
      else Reflect.deleteProperty(navigator, 'share');
    }
  });
});

describe('canonicalCommunityEventUrl', () => {
  it('accepts only the backend canonical HTTPS URL', () => {
    expect(canonicalCommunityEventUrl({ public_id: 'event-1', canonical_url: 'https://community.example/community/events/event-1/' })).toBe('https://community.example/community/events/event-1/');
    expect(canonicalCommunityEventUrl({ public_id: 'event-1', canonical_url: 'http://community.example/community/events/event-1/' })).toBeNull();
    expect(canonicalCommunityEventUrl({ public_id: 'event-1', canonical_url: 'https://community.example/community/events/event-2/' })).toBeNull();
    expect(canonicalCommunityEventUrl({ public_id: 'event-1', canonical_url: null })).toBeNull();
  });
});
