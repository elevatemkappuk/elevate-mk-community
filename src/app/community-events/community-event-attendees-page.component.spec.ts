import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';

import { CommunityAuthService } from '../api/community-auth.service';
import { CommunityApiService, CommunityEventAttendeePage } from '../api/community-api.service';
import { CommunityEventAttendeesPageComponent } from './community-event-attendees-page.component';

const event = {
  public_id: 'event-1', slug: 'event-1', name: 'Community workshop', short_description: 'Summary',
  description_html: '<p>Details</p>', start_at: '2026-12-12T10:00:00Z', end_at: null,
  timezone: 'Europe/London', format: 'IN_PERSON' as const, location_name: 'Milton Keynes', category: null,
  status: 'SCHEDULED' as const, lifecycle: 'upcoming' as const, media: [], speakers: [], sponsors: [],
  agenda: null, venue_details: null, series: null, online: null, canonical_url: null,
};

describe('CommunityEventAttendeesPageComponent', () => {
  function setup(attendeeResponse: CommunityEventAttendeePage = { discovery_enabled: true, confirmed_count: 3, count: 1, next: null, previous: null, results: [{ directory_id: 'directory-1', profile_url: '/api/v1/community/directory/directory-1/', first_name: 'Amina', last_name: 'Khan', photo_url: null, professional: { job_title: 'Consultant', company: 'Elevate' } }] }) {
    const epoch$ = new Subject<number>();
    const api = { getEvent: vi.fn(() => of(event)), getEventAttendees: vi.fn(() => of(attendeeResponse)) };
    const auth = { authenticationEpoch$: epoch$.asObservable(), getAuthenticationEpoch: vi.fn(() => 0), clearCurrentUser: vi.fn(), logout: vi.fn(() => of(void 0)) };
    TestBed.configureTestingModule({ imports: [CommunityEventAttendeesPageComponent], providers: [{ provide: CommunityApiService, useValue: api }, { provide: CommunityAuthService, useValue: auth }, provideRouter([]), { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'event-1' } } } }] });
    const fixture = TestBed.createComponent(CommunityEventAttendeesPageComponent);
    fixture.detectChanges();
    return { fixture, api, epoch$ };
  }

  it('loads the public UUID list contract and renders safe attendee fields', () => {
    const { fixture, api } = setup();
    expect(api.getEventAttendees).toHaveBeenCalledWith('event-1');
    expect(fixture.nativeElement.textContent).toContain('Community workshop');
    expect(fixture.nativeElement.textContent).toContain('Amina Khan');
    expect(fixture.nativeElement.textContent).toContain('3 confirmed registrations');
    expect(fixture.nativeElement.textContent).not.toContain('directory-1');
  });

  it('renders a privacy-safe empty state when discovery is disabled', () => {
    const { fixture } = setup({ discovery_enabled: false, confirmed_count: null, count: 0, next: null, previous: null, results: [] });
    expect(fixture.nativeElement.textContent).toContain('Attendee discovery is unavailable');
    expect(fixture.nativeElement.textContent).not.toContain('confirmed registrations');
  });

  it('keeps the confirmed count visible when the filtered attendee list is empty', () => {
    const { fixture } = setup({ discovery_enabled: true, confirmed_count: 4, count: 0, next: null, previous: null, results: [] });
    expect(fixture.nativeElement.textContent).toContain('4 confirmed registrations');
    expect(fixture.nativeElement.textContent).toContain('No attendee profiles are visible');
  });
});
