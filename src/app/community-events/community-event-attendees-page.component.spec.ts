import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';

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
  function setup(attendeeResponse: CommunityEventAttendeePage = { discovery_enabled: true, confirmed_count: 3, community_confirmed_count: 1, count: 1, next: null, previous: null, results: [{ directory_id: 'directory-1', profile_url: '/api/v1/community/directory/directory-1/', first_name: 'Amina', last_name: 'Khan', photo_url: null, professional: { job_title: 'Consultant', company: 'Elevate' } }] }) {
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
    expect(fixture.nativeElement.textContent).toContain('1 Community member going');
    expect(fixture.nativeElement.textContent).toContain('Attendees');
    expect(fixture.nativeElement.textContent).toContain('Only members who share their attendance are shown.');
    expect(fixture.nativeElement.textContent).not.toContain('Community visibility');
    expect(fixture.nativeElement.textContent).not.toContain('Visible attendees');
    expect(fixture.nativeElement.querySelector('.event-attendees-heading a')?.textContent).toContain('Back to event');
    expect(fixture.nativeElement.querySelector('.event-attendees-heading a')?.getAttribute('href')).toBe('/community/events/event-1');
    expect(fixture.nativeElement.querySelector('.event-attendee-card')?.getAttribute('href')).toBe('/community/directory/directory-1');
    expect(fixture.nativeElement.textContent).not.toContain('directory-1');
  });

  it('renders a privacy-safe empty state when discovery is disabled', () => {
    const { fixture } = setup({ discovery_enabled: false, confirmed_count: null, community_confirmed_count: null, count: 0, next: null, previous: null, results: [] });
    expect(fixture.nativeElement.textContent).toContain('Attendee discovery is unavailable');
    expect(fixture.nativeElement.textContent).not.toContain('Community member');
  });

  it('keeps the confirmed count visible when the filtered attendee list is empty', () => {
    const { fixture } = setup({ discovery_enabled: true, confirmed_count: 4, community_confirmed_count: 0, count: 0, next: null, previous: null, results: [] });
    expect(fixture.nativeElement.textContent).toContain('0 Community members going');
    expect(fixture.nativeElement.textContent).toContain('No attendee profiles are visible');
  });

  it('debounces server search, resets to page one and provides an accessible clear action', () => {
    vi.useFakeTimers();
    try {
      const { fixture, api } = setup();
      fixture.componentInstance.searchControl.setValue('  Helen  ');
      vi.advanceTimersByTime(350);
      fixture.detectChanges();
      expect(api.getEventAttendees).toHaveBeenLastCalledWith('event-1', { q: '  Helen  ', page: 1 });
      expect(fixture.nativeElement.querySelector('.event-attendees-search__clear')?.getAttribute('aria-label')).toBe('Clear attendee search');
    } finally {
      vi.useRealTimers();
    }
  });

  it('cancels older attendee requests so stale responses cannot replace newer results', () => {
    vi.useFakeTimers();
    try {
      const { fixture, api } = setup();
      const older = new Subject<CommunityEventAttendeePage>();
      const newer = new Subject<CommunityEventAttendeePage>();
      api.getEventAttendees.mockReturnValueOnce(older).mockReturnValueOnce(newer);
      fixture.componentInstance.searchControl.setValue('Older');
      vi.advanceTimersByTime(350);
      fixture.componentInstance.searchControl.setValue('Newer');
      vi.advanceTimersByTime(350);
      newer.next({ discovery_enabled: true, confirmed_count: 2, community_confirmed_count: 1, count: 1, next: null, previous: null, results: [{ directory_id: 'new-directory', profile_url: '/api/v1/community/directory/new-directory/', first_name: 'New', last_name: 'Result', photo_url: null, professional: { job_title: 'Consultant', company: 'Elevate' } }] });
      older.next({ discovery_enabled: true, confirmed_count: 2, community_confirmed_count: 1, count: 1, next: null, previous: null, results: [{ directory_id: 'old-directory', profile_url: '/api/v1/community/directory/old-directory/', first_name: 'Old', last_name: 'Result', photo_url: null, professional: { job_title: 'Consultant', company: 'Elevate' } }] });
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('New Result');
      expect(fixture.nativeElement.textContent).not.toContain('Old Result');
    } finally {
      vi.useRealTimers();
    }
  });

  it('retains the authorized attendee grid while a same-Event search is pending', () => {
    vi.useFakeTimers();
    try {
      const { fixture, api } = setup();
      const pending = new Subject<CommunityEventAttendeePage>();
      api.getEventAttendees.mockReturnValueOnce(pending);
      fixture.componentInstance.searchControl.setValue('Helen');
      vi.advanceTimersByTime(350);
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('Amina Khan');
      expect(fixture.nativeElement.textContent).not.toContain('No attendees match your search.');
      expect(fixture.nativeElement.querySelector('.event-attendees-search__loading')?.getAttribute('aria-label')).toBe('Loading attendee results');
      expect(fixture.componentInstance.searchLoading()).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not render an empty state until an empty search response completes', () => {
    vi.useFakeTimers();
    try {
      const { fixture, api } = setup();
      const pending = new Subject<CommunityEventAttendeePage>();
      api.getEventAttendees.mockReturnValueOnce(pending);
      fixture.componentInstance.searchControl.setValue('Nobody');
      vi.advanceTimersByTime(350);
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).not.toContain('No attendees match your search.');
      pending.next({ discovery_enabled: true, confirmed_count: 4, community_confirmed_count: 2, count: 0, next: null, previous: null, results: [] });
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('No attendees match your search.');
    } finally {
      vi.useRealTimers();
    }
  });

  it('clears retained attendee data when a search reveals lost authorization', () => {
    vi.useFakeTimers();
    try {
      const { fixture, api } = setup();
      api.getEventAttendees.mockReturnValueOnce(throwError(() => ({ status: 403 })));
      fixture.componentInstance.searchControl.setValue('Restricted');
      vi.advanceTimersByTime(350);
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).not.toContain('Amina Khan');
      expect(fixture.nativeElement.textContent).toContain('Attendee information is unavailable.');
    } finally {
      vi.useRealTimers();
    }
  });

  it('uses backend pagination and distinguishes no search matches from no visible profiles', () => {
    const { fixture, api } = setup({ discovery_enabled: true, confirmed_count: 4, community_confirmed_count: 2, count: 21, next: 'next', previous: null, results: [{ directory_id: 'directory-1', profile_url: '/api/v1/community/directory/directory-1/', first_name: 'Amina', last_name: 'Khan', photo_url: null, professional: { job_title: 'Consultant', company: 'Elevate' } }] });
    expect(fixture.nativeElement.textContent).toContain('Page 1 of 2');
    const next = fixture.nativeElement.querySelector('.event-attendees-pagination button:last-child') as HTMLButtonElement;
    next.click();
    fixture.detectChanges();
    expect(api.getEventAttendees).toHaveBeenLastCalledWith('event-1', { q: '', page: 2 });
  });

  it('distinguishes no search matches from no visible profiles', () => {
    vi.useFakeTimers();
    try {
      const { fixture, api } = setup();
      api.getEventAttendees.mockReturnValueOnce(of({ discovery_enabled: true, confirmed_count: 4, community_confirmed_count: 2, count: 0, next: null, previous: null, results: [] }));
      fixture.componentInstance.searchControl.setValue('Nobody');
      vi.advanceTimersByTime(350);
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('No attendees match your search.');
    } finally {
      vi.useRealTimers();
    }
  });
});
