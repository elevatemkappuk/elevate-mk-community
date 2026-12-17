import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';

import { API_CONFIG } from '../core/http/api-config';
import { communityCredentialsInterceptor, setCommunityCsrfToken } from '../core/http/community-http.interceptors';
import { CommunityAuthService } from './community-auth.service';
import { CommunityApiService } from './community-api.service';

describe('CommunityApiService', () => {
  let service: CommunityApiService;
  let http: HttpTestingController;
  let auth: { bootstrapCsrf: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        CommunityApiService,
        provideHttpClient(withInterceptors([communityCredentialsInterceptor])),
        provideHttpClientTesting(),
        { provide: API_CONFIG, useValue: { apiBaseUrl: '/api/v1' } },
        { provide: CommunityAuthService, useValue: auth = { bootstrapCsrf: vi.fn(() => of(void 0)) } },
      ],
    });
    service = TestBed.inject(CommunityApiService);
    http = TestBed.inject(HttpTestingController);
    setCommunityCsrfToken('csrf-token');
  });

  afterEach(() => http.verify());

  it('maps directory search, filters and page into the authenticated request', () => {
    service.getDirectory({ q: '  Amina  ', industry: 'technology', skill: 'strategy', interest: 'networking', page: 2 }).subscribe();
    const request = http.expectOne((candidate) => candidate.url === '/api/v1/community/directory/');
    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.params.get('q')).toBe('Amina');
    expect(request.request.params.get('industry')).toBe('technology');
    expect(request.request.params.get('skill')).toBe('strategy');
    expect(request.request.params.get('interest')).toBe('networking');
    expect(request.request.params.get('page')).toBe('2');
    request.flush({ count: 0, next: null, previous: null, results: [] });
  });

  it('loads Community posts with the backend purpose and page contract', () => {
    service.getCommunityPosts({ purpose: 'OPPORTUNITY', page: 2 }).subscribe();
    const request = http.expectOne('/api/v1/community/posts/?purpose=OPPORTUNITY&page=2');
    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBe(true);
    request.flush({ count: 0, next: null, previous: null, results: [] });
  });

  it('maps Event discovery filters and authoritative next-event selection', () => {
    service.getEvents({ q: ' winter ', lifecycle: 'past', from_date: '2026-01-01', to_date: '2026-01-31', format: 'IN_PERSON', location: 'Milton Keynes', audience: 'MEMBERS_ONLY', page: 2 }).subscribe();
    let request = http.expectOne((candidate) => candidate.url === '/api/v1/community/events/');
    expect(request.request.params.get('q')).toBe('winter');
    expect(request.request.params.get('lifecycle')).toBe('past');
    expect(request.request.params.get('format')).toBe('IN_PERSON');
    expect(request.request.params.get('audience')).toBe('MEMBERS_ONLY');
    expect(request.request.params.get('page')).toBe('2');
    request.flush({ count: 0, next: null, previous: null, results: [] });

    service.getEvents({ next_event: true }).subscribe();
    request = http.expectOne('/api/v1/community/events/?next_event=true');
    expect(request.request.withCredentials).toBe(true);
    request.flush({ count: 0, next: null, previous: null, results: [] });
  });

  it('uses UUID consumer detail, related-resource and calendar contracts', () => {
    service.getEvent('event-1').subscribe();
    let request = http.expectOne('/api/v1/community/events/event-1/');
    expect(request.request.withCredentials).toBe(true);
    request.flush({});
    service.getEventSeries('series-1').subscribe();
    request = http.expectOne('/api/v1/community/event-series/series-1/');
    request.flush({});
    service.getSpeaker('speaker-1').subscribe();
    request = http.expectOne('/api/v1/community/speakers/speaker-1/');
    request.flush({});
    service.getSponsor('sponsor-1').subscribe();
    request = http.expectOne('/api/v1/community/sponsors/sponsor-1/');
    request.flush({});
    service.downloadEventCalendar('event-1').subscribe();
    request = http.expectOne('/api/v1/community/events/event-1/calendar/');
    expect(request.request.responseType).toBe('blob');
    request.flush(new Blob(['BEGIN:VCALENDAR'], { type: 'text/calendar' }));
  });

  it('uses UUID attendee preview and list contracts without exposing internal identifiers', () => {
    service.getEventAttendeePreview('event-1').subscribe();
    let request = http.expectOne('/api/v1/community/events/event-1/attendees/preview/');
    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBe(true);
    request.flush({ discovery_enabled: true, confirmed_count: 2, community_confirmed_count: 1, attendees: [], has_more: false });

    service.getEventAttendees('event-1').subscribe();
    request = http.expectOne('/api/v1/community/events/event-1/attendees/');
    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBe(true);
    request.flush({ discovery_enabled: true, confirmed_count: 2, community_confirmed_count: 1, count: 0, next: null, previous: null, results: [] });
  });

  it('uses the UUID Event attendance visibility contracts and preserves nullable overrides', () => {
    service.getEventAttendanceVisibility('event-1').subscribe();
    let request = http.expectOne('/api/v1/community/events/event-1/attendance-visibility/');
    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBe(true);
    request.flush({ attendance_visible: null, global_attendance_visible: true, effective_attendance_visible: true });

    service.updateEventAttendanceVisibility('event-1', false).subscribe();
    request = http.expectOne('/api/v1/community/events/event-1/attendance-visibility/');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ attendance_visible: false });
    expect(request.request.headers.get('X-CSRFToken')).toBe('csrf-token');
    request.flush({ attendance_visible: false, global_attendance_visible: true, effective_attendance_visible: false });
  });

  it('sends trimmed attendee search and server pagination parameters', () => {
    service.getEventAttendees('event-1', { q: '  Helen Amoako  ', page: 2 }).subscribe();
    const request = http.expectOne((candidate) => candidate.url === '/api/v1/community/events/event-1/attendees/'
      && candidate.params.get('q') === 'Helen Amoako'
      && candidate.params.get('page') === '2');
    expect(request.request.withCredentials).toBe(true);
    request.flush({ discovery_enabled: true, confirmed_count: 4, community_confirmed_count: 2, count: 2, next: null, previous: 'previous', results: [] });
  });

  it('loads a Community post detail by encoded public id', () => {
    service.getCommunityPost('post/one').subscribe();
    const request = http.expectOne('/api/v1/community/posts/post%2Fone/');
    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBe(true);
    request.flush({});
  });

  it('uses CSRF and a stable idempotency key for post and reply creation', () => {
    service.createCommunityPost({ purpose: 'ASK', headline: 'Need help', body: 'A useful question', audience: 'ELEVATE_COMMUNITY' }, 'post-key').subscribe();
    let request = http.expectOne('/api/v1/community/posts/');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ purpose: 'ASK', headline: 'Need help', body: 'A useful question', audience: 'ELEVATE_COMMUNITY' });
    expect(request.request.headers.get('Idempotency-Key')).toBe('post-key');
    expect(request.request.headers.get('X-CSRFToken')).toBe('csrf-token');
    request.flush({ public_id: 'post-1' });

    service.createCommunityReply('post/one', { body: 'A reply', reply_to_id: 'reply-1' }, 'reply-key').subscribe();
    request = http.expectOne('/api/v1/community/posts/post%2Fone/replies/');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ body: 'A reply', reply_to_id: 'reply-1' });
    expect(request.request.headers.get('Idempotency-Key')).toBe('reply-key');
    request.flush({ public_id: 'reply-1' });
  });

  it('updates and deletes a Community post through the authenticated contract', () => {
    service.updateCommunityPost('post/one', { headline: 'Updated headline', body: 'Updated body' }).subscribe();
    let request = http.expectOne('/api/v1/community/posts/post%2Fone/');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ headline: 'Updated headline', body: 'Updated body' });
    expect(request.request.headers.get('X-CSRFToken')).toBe('csrf-token');
    expect(request.request.withCredentials).toBe(true);
    request.flush({ public_id: 'post-1' });

    service.deleteCommunityPost('post/one').subscribe();
    request = http.expectOne('/api/v1/community/posts/post%2Fone/');
    expect(request.request.method).toBe('DELETE');
    expect(request.request.headers.get('X-CSRFToken')).toBe('csrf-token');
    request.flush(null);
  });

  it('loads replies and uses the reply/report mutation contracts', () => {
    service.getCommunityReplies('post-1', 2).subscribe();
    let request = http.expectOne('/api/v1/community/posts/post-1/replies/?page=2');
    expect(request.request.method).toBe('GET');
    request.flush({ count: 0, next: null, previous: null, results: [] });

    service.editCommunityReply('post-1', 'reply-1', 'Edited').subscribe();
    request = http.expectOne('/api/v1/community/posts/post-1/replies/reply-1/');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ body: 'Edited' });
    request.flush({ public_id: 'reply-1' });

    service.deleteCommunityReply('post-1', 'reply-1').subscribe();
    request = http.expectOne('/api/v1/community/posts/post-1/replies/reply-1/');
    expect(request.request.method).toBe('DELETE');
    request.flush(null);

    service.reportCommunityPost('post-1', { reason: 'OFF_TOPIC', details: '' }).subscribe();
    request = http.expectOne('/api/v1/community/posts/post-1/report/');
    expect(request.request.method).toBe('POST');
    request.flush({ detail: 'Report received.' });

    service.reportCommunityReply('post-1', 'reply-1', { reason: 'OTHER', details: 'Needs review' }).subscribe();
    request = http.expectOne('/api/v1/community/posts/post-1/replies/reply-1/report/');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ reason: 'OTHER', details: 'Needs review' });
    request.flush({ detail: 'Report received.' });
  });

  it('omits blank search and empty filters', () => {
    service.getDirectory({ q: '   ', industry: '', skill: '', interest: '', page: 1 }).subscribe();
    const request = http.expectOne('/api/v1/community/directory/');
    expect(request.request.params.keys()).toEqual([]);
    request.flush({ count: 0, next: null, previous: null, results: [] });
  });

  it('loads a directory profile by encoded id with credentials', () => {
    service.getDirectoryProfile('member/one').subscribe();
    const request = http.expectOne('/api/v1/community/directory/member%2Fone/');
    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBe(true);
    request.flush({});
  });

  it('sends connection mutations with credentials and the C2 contract', () => {
    service.sendConnectionRequest('member-1').subscribe();
    let request = http.expectOne('/api/v1/community/connections/requests/');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ directory_id: 'member-1' });
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.headers.get('X-CSRFToken')).toBe('csrf-token');
    request.flush({ connection_id: 'connection-1', member: {} });

    service.acceptConnection('connection/1').subscribe();
    request = http.expectOne('/api/v1/community/connections/connection%2F1/accept/');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({});
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.headers.get('X-CSRFToken')).toBe('csrf-token');
    request.flush({ connection_id: 'connection-1', member: {} });

    service.declineConnection('connection-1').subscribe();
    request = http.expectOne('/api/v1/community/connections/connection-1/decline/');
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.headers.get('X-CSRFToken')).toBe('csrf-token');
    request.flush({ connection_id: 'connection-1', member: {} });

    service.removeConnection('connection-1').subscribe();
    request = http.expectOne('/api/v1/community/connections/connection-1/');
    expect(request.request.method).toBe('DELETE');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.headers.get('X-CSRFToken')).toBe('csrf-token');
    request.flush(null);
    expect(auth.bootstrapCsrf).toHaveBeenCalledTimes(4);
  });

  it('loads paginated connections and request directions from query parameters', () => {
    service.getConnections(2).subscribe();
    let request = http.expectOne('/api/v1/community/connections/?page=2');
    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBe(true);
    request.flush({ count: 25, next: null, previous: 'previous', results: [] });

    service.getConnectionRequests('incoming').subscribe();
    request = http.expectOne('/api/v1/community/connections/requests/?direction=incoming');
    expect(request.request.params.get('direction')).toBe('incoming');
    request.flush({ count: 0, next: null, previous: null, results: [] });

    service.getConnectionRequests('incoming', 1, 3).subscribe();
    request = http.expectOne('/api/v1/community/connections/requests/?direction=incoming&page_size=3');
    expect(request.request.params.get('page_size')).toBe('3');
    request.flush({ count: 0, next: null, previous: null, results: [] });

    service.getConnectionRequests('outgoing', 3).subscribe();
    request = http.expectOne('/api/v1/community/connections/requests/?direction=outgoing&page=3');
    expect(request.request.params.get('direction')).toBe('outgoing');
    expect(request.request.params.get('page')).toBe('3');
    request.flush({ count: 0, next: null, previous: null, results: [] });
  });
});
