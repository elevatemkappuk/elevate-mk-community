import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';

import { CommunityApiService, CommunityMyEventsPage } from '../api/community-api.service';
import { CommunityAuthService } from '../api/community-auth.service';
import { CommunityMyEventsPageComponent } from './community-my-events-page.component';

const page: CommunityMyEventsPage = {
  count: 1,
  page: 1,
  page_size: 20,
  results: [{
    category: 'upcoming',
    event: { public_id: 'event-1', name: 'Community Event', start_at: '2026-12-20T10:00:00Z', end_at: null, timezone: 'Europe/London', format: 'IN_PERSON', location: 'Milton Keynes', status: 'SCHEDULED', lifecycle: 'upcoming' },
    participation_state: 'CONFIRMED',
    participation: { status: 'REGISTERED', registration_lifecycle: 'CONFIRMED', registration_method: 'STAFF', reconfirmation_required: false, reconfirmation_deadline: null, reconfirmation_version: null, ticket: { reference: 'ticket-1', status: 'ISSUED', effective_valid: true } },
    registration: { availability: 'DISABLED' },
    actions: { can_join: false, can_cancel: true, can_rejoin: false, can_reconfirm: false, can_view_ticket: true, can_download_ticket: true, can_resend: true },
  }],
};

describe('CommunityMyEventsPageComponent', () => {
  function setup(response = of(page)) {
    const query$ = new Subject<ReturnType<typeof convertToParamMap>>();
    const epoch$ = new Subject<number>();
    const api = { getMyEvents: vi.fn(() => response), cancelEventParticipation: vi.fn(() => of(page.results[0])), rejoinEventParticipation: vi.fn(() => of(page.results[0])), reconfirmEventParticipation: vi.fn(() => of(page.results[0])) };
    const auth = { authenticationEpoch$: epoch$.asObservable(), getAuthenticationEpoch: vi.fn(() => 0), clearCurrentUser: vi.fn(), logout: vi.fn(() => of(void 0)) };
    TestBed.configureTestingModule({
      imports: [CommunityMyEventsPageComponent],
      providers: [
        { provide: CommunityApiService, useValue: api },
        { provide: CommunityAuthService, useValue: auth },
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { queryParamMap: query$.asObservable(), snapshot: { queryParamMap: convertToParamMap({}) } } },
      ],
    });
    const fixture = TestBed.createComponent(CommunityMyEventsPageComponent);
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.detectChanges();
    query$.next(convertToParamMap({}));
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance, api, auth, router, query$, epoch$ };
  }

  it('defaults to Upcoming and requests the server category with pagination', () => {
    const { component, api, fixture } = setup();
    expect(component.category()).toBe('upcoming');
    expect(api.getMyEvents).toHaveBeenCalledWith('upcoming', 1, 20);
    expect(fixture.nativeElement.textContent).toContain('Community Event');
    expect(fixture.nativeElement.textContent).toContain('Registered by Elevate MK');
    expect(fixture.nativeElement.textContent).toContain('Ticket: Valid');
    expect(fixture.nativeElement.querySelector('.community-status-badge--valid')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.my-event-ticket-link')?.classList.contains('community-secondary-action')).toBe(true);
  });

  it('switches category through the route instead of filtering locally', () => {
    const { component, router } = setup();
    component.selectCategory('cancelled');
    expect(router.navigate).toHaveBeenCalledWith([], { relativeTo: expect.anything(), queryParams: { category: 'cancelled', page: null }, queryParamsHandling: 'merge' });
  });

  it('renders empty and error states without retaining protected rows', () => {
    const empty: CommunityMyEventsPage = { ...page, count: 0, results: [] };
    const { fixture } = setup(of(empty));
    expect(fixture.nativeElement.textContent).toContain('No upcoming Events');
    const errorApi = TestBed.inject(CommunityApiService) as unknown as { getMyEvents: ReturnType<typeof vi.fn> };
    errorApi.getMyEvents.mockReturnValue(throwError(() => ({ status: 500, body: null })));
    (fixture.componentInstance as unknown as { load: () => void }).load();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('temporarily unavailable');
    expect(fixture.componentInstance.events()).toEqual([]);
  });

  it('clears rows when the authentication epoch changes and ignores late responses', () => {
    const response$ = new Subject<CommunityMyEventsPage>();
    const { component, fixture, epoch$ } = setup(response$);
    epoch$.next(1);
    response$.next(page);
    fixture.detectChanges();
    expect(component.events()).toEqual([]);
    expect(fixture.nativeElement.textContent).not.toContain('Community Event');
  });
});
