import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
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
  function setup(response$: Observable<unknown> = of(detail), calendarResponse: Observable<Blob> = throwError(() => ({ status: 500, body: null }))) {
    const epoch$ = new Subject<number>();
    const api = {
      getEvent: vi.fn(() => response$),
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
        { provide: Router, useValue: { navigateByUrl: vi.fn() } },
        { provide: ActivatedRoute, useValue: { paramMap: of({ get: (key: string) => key === 'eventId' ? 'event-1' : null }), snapshot: { paramMap: { get: () => 'event-1' } } } },
      ],
    });
    const fixture = TestBed.createComponent(CommunityEventDetailPageComponent);
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance, api, auth, epoch$ };
  }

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
