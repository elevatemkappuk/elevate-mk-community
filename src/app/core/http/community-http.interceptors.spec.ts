import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { API_CONFIG } from './api-config';
import { CommunityAuthService } from '../../api/community-auth.service';
import { communityCredentialsInterceptor, isCommunityApiUrl, setCommunityCsrfToken } from './community-http.interceptors';

describe('Community HTTP boundary', () => {
  let http: HttpTestingController;
  let client: HttpClient;
  let auth: { clearCurrentUser: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([communityCredentialsInterceptor])),
        provideHttpClientTesting(),
        { provide: API_CONFIG, useValue: { apiBaseUrl: '/api/v1' } },
        { provide: CommunityAuthService, useValue: auth = { clearCurrentUser: vi.fn() } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    client = TestBed.inject(HttpClient);
    setCommunityCsrfToken('csrf-token');
  });

  afterEach(() => http.verify());

  it('accepts the configured API path and descendants, but not similar prefixes', () => {
    expect(isCommunityApiUrl('/api/v1/community/me/', '/api/v1')).toBe(true);
    expect(isCommunityApiUrl('/api/v1/', '/api/v1')).toBe(true);
    expect(isCommunityApiUrl('/api/v10/community/me/', '/api/v1')).toBe(false);
    expect(isCommunityApiUrl('/api/v1-evil/community/me/', '/api/v1')).toBe(false);
  });

  it('requires the configured origin for absolute URLs', () => {
    expect(isCommunityApiUrl('https://example.test/api/v1/community/me/', 'https://example.test/api/v1')).toBe(true);
    expect(isCommunityApiUrl('https://example.test.evil/api/v1/community/me/', 'https://example.test/api/v1')).toBe(false);
    expect(isCommunityApiUrl('http://example.test:8080/api/v1/community/me/', 'https://example.test/api/v1')).toBe(false);
    expect(isCommunityApiUrl('//example.test/api/v1/community/me/', 'https://example.test/api/v1')).toBe(false);
  });

  it('attaches credentials and CSRF only to the intended API boundary', () => {
    client.post('/api/v1/community/login/', {}).subscribe();
    const apiRequest = http.expectOne('/api/v1/community/login/');
    expect(apiRequest.request.withCredentials).toBe(true);
    expect(apiRequest.request.headers.get('X-CSRFToken')).toBe('csrf-token');
    apiRequest.flush({});

    client.post('/api/v1-evil/community/login/', {}).subscribe();
    const unrelatedRequest = http.expectOne('/api/v1-evil/community/login/');
    expect(unrelatedRequest.request.withCredentials).toBe(false);
    expect(unrelatedRequest.request.headers.has('X-CSRFToken')).toBe(false);
    unrelatedRequest.flush({});
  });

  it('clears the Community session boundary on an API 401', () => {
    client.get('/api/v1/community/me/').subscribe({ error: () => undefined });
    const request = http.expectOne('/api/v1/community/me/');
    request.flush({ detail: 'expired' }, { status: 401, statusText: 'Unauthorized' });
    expect(auth.clearCurrentUser).toHaveBeenCalledOnce();
  });
});
