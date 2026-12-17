import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';

import { CommunityAuthService } from '../api/community-auth.service';
import { CommunityApiService, CommunityEventAttendeePreview } from '../api/community-api.service';
import { CommunityEventAttendeePreviewComponent } from './community-event-attendee-preview.component';

describe('CommunityEventAttendeePreviewComponent', () => {
  function setup(response: CommunityEventAttendeePreview = { discovery_enabled: true, confirmed_count: 6, community_confirmed_count: 1, attendees: [{ directory_id: 'directory-1', profile_url: '/api/v1/community/directory/directory-1/', first_name: 'Amina', last_name: 'Khan', photo_url: null, professional: { job_title: 'Consultant', company: 'Elevate' } }], has_more: true }) {
    const epoch$ = new Subject<number>();
    const api = { getEventAttendeePreview: vi.fn(() => of(response)) };
    const auth = { authenticationEpoch$: epoch$.asObservable(), getAuthenticationEpoch: vi.fn(() => 0), clearCurrentUser: vi.fn() };
    TestBed.configureTestingModule({
      imports: [CommunityEventAttendeePreviewComponent],
      providers: [{ provide: CommunityApiService, useValue: api }, { provide: CommunityAuthService, useValue: auth }, provideRouter([])],
    });
    const fixture = TestBed.createComponent(CommunityEventAttendeePreviewComponent);
    fixture.componentInstance.eventPublicId = 'event-1';
    fixture.componentInstance.ngOnChanges();
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance, api, epoch$ };
  }

  it('renders only the backend-provided visible identities and links to the dedicated page', () => {
    const { fixture, api } = setup();
    expect(api.getEventAttendeePreview).toHaveBeenCalledWith('event-1');
    expect(fixture.nativeElement.textContent).toContain('Amina Khan');
    expect(fixture.nativeElement.textContent).toContain('1 Community member going');
    expect(fixture.nativeElement.textContent).toContain("Who's going");
    expect(fixture.nativeElement.textContent).toContain('View attendees');
    expect(fixture.nativeElement.textContent).toContain('Only members who share their attendance are shown.');
    expect(fixture.nativeElement.textContent).not.toContain('Community visibility');
    expect(fixture.nativeElement.querySelector('.event-attendee-preview__count-icon svg')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('a')?.getAttribute('href')).toBe('/community/events/event-1/attendees');
  });

  it('keeps disabled discovery private and does not offer attendee navigation', () => {
    const { fixture } = setup({ discovery_enabled: false, confirmed_count: null, community_confirmed_count: null, attendees: [], has_more: false });
    expect(fixture.nativeElement.textContent).toContain('Attendee discovery is not available');
    expect(fixture.nativeElement.querySelector('a')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Community member');
  });

  it('keeps the confirmed count visible when no attendee identities are disclosed', () => {
    const { fixture } = setup({ discovery_enabled: true, confirmed_count: 4, community_confirmed_count: 0, attendees: [], has_more: false });
    expect(fixture.nativeElement.textContent).toContain('0 Community members going');
    expect(fixture.nativeElement.textContent).toContain('No attendee profiles are visible');
  });

  it('provides a safe error state without exposing the API response', () => {
    const epoch$ = new Subject<number>();
    const api = { getEventAttendeePreview: vi.fn(() => throwError(() => ({ status: 500, body: { internal: 'hidden' } }))) };
    const auth = { authenticationEpoch$: epoch$.asObservable(), getAuthenticationEpoch: vi.fn(() => 0), clearCurrentUser: vi.fn() };
    TestBed.configureTestingModule({ imports: [CommunityEventAttendeePreviewComponent], providers: [{ provide: CommunityApiService, useValue: api }, { provide: CommunityAuthService, useValue: auth }, provideRouter([])] });
    const fixture = TestBed.createComponent(CommunityEventAttendeePreviewComponent);
    fixture.componentInstance.eventPublicId = 'event-1';
    fixture.componentInstance.ngOnChanges();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('temporarily unavailable');
    expect(fixture.nativeElement.textContent).not.toContain('internal');
  });
});
