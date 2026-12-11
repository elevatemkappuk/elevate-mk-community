import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';

import { CommunityApiService } from '../api/community-api.service';
import { CommunityAuthService } from '../api/community-auth.service';
import { API_CONFIG } from '../core/http/api-config';
import { CommunityRelatedResourcePageComponent, classifyCommunityRelatedResourceError } from './community-related-resource-page.component';

describe('classifyCommunityRelatedResourceError', () => {
  it('keeps server, unavailable and authorization failures distinct', () => {
    expect(classifyCommunityRelatedResourceError(500)).toBe('server');
    expect(classifyCommunityRelatedResourceError(404)).toBe('unavailable');
    expect(classifyCommunityRelatedResourceError(403)).toBe('authorization');
  });
});

describe('CommunityRelatedResourcePageComponent', () => {
  function setup(request$: Observable<unknown>, kind: 'series' | 'speaker' | 'sponsor' = 'speaker') {
    const epoch$ = new Subject<number>();
    const api = {
      getEventSeries: vi.fn(() => request$),
      getSpeaker: vi.fn(() => request$),
      getSponsor: vi.fn(() => request$),
    };
    const auth = {
      authenticationEpoch$: epoch$.asObservable(),
      getAuthenticationEpoch: vi.fn(() => 0),
      clearCurrentUser: vi.fn(),
      logout: vi.fn(() => of(void 0)),
    };
    TestBed.configureTestingModule({
      imports: [CommunityRelatedResourcePageComponent],
      providers: [
        { provide: CommunityApiService, useValue: api },
        { provide: CommunityAuthService, useValue: auth },
        { provide: API_CONFIG, useValue: { apiBaseUrl: '/api/v1' } },
        { provide: Router, useValue: { navigateByUrl: vi.fn() } },
        { provide: ActivatedRoute, useValue: { paramMap: of({ get: (key: string) => key === 'resourceId' ? 'resource-1' : null }), snapshot: { data: { resource: kind }, paramMap: { get: () => 'resource-1' } } } },
      ],
    });
    const fixture = TestBed.createComponent(CommunityRelatedResourcePageComponent);
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance, auth, epoch$ };
  }

  it('loads an authorized Speaker resource through its UUID contract', () => {
    const { component } = setup(of({ public_id: 'speaker-1', display_name: 'Ada Lovelace', engagements: [] }));
    expect(component.resource()?.public_id).toBe('speaker-1');
    expect(component.kind()).toBe('speaker');
  });

  it('loads Series resources and exposes authorized related Events', () => {
    const { component } = setup(of({ public_id: 'series-1', title: 'Series', short_description: '', description_html: '', category: null, format: 'IN_PERSON', timezone: 'Europe/London', occurrences: [{ public_id: 'event-1', slug: null, name: 'Event', start_at: '2026-12-12T10:00:00Z', end_at: null, timezone: 'Europe/London', status: 'SCHEDULED', lifecycle: 'upcoming' }] }), 'series');
    expect(component.kind()).toBe('series');
    expect(component.occurrences()[0].public_id).toBe('event-1');
  });

  it('loads Sponsor resources through their UUID contract', () => {
    const { component } = setup(of({ public_id: 'sponsor-1', display_name: 'Sponsor', description: '', website_url: null, linkedin_url: null, recognitions: [] }), 'sponsor');
    expect(component.kind()).toBe('sponsor');
    expect(component.resource()?.public_id).toBe('sponsor-1');
  });

  it('renders an unavailable state for withdrawn or missing resources', () => {
    const { component } = setup(throwError(() => ({ status: 404, body: null })));
    expect(component.resource()).toBeNull();
    expect(component.error()).toBe('unavailable');
  });

  it('invalidates the resource when the authentication epoch changes', () => {
    const { component, fixture, epoch$ } = setup(of({ public_id: 'speaker-1', display_name: 'Ada Lovelace', engagements: [] }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.resource-header')).not.toBeNull();
    epoch$.next(1);
    fixture.detectChanges();
    expect(component.resource()).toBeNull();
    expect(component.error()).toBe('authorization');
    expect(fixture.nativeElement.querySelector('.resource-header')).toBeNull();
  });

  it('does not allow a late related-resource response to repopulate restricted state', () => {
    const request$ = new Subject<unknown>();
    const { component, epoch$ } = setup(request$);
    request$.next({ public_id: 'speaker-1', display_name: 'Ada Lovelace', engagements: [] });
    expect(component.resource()?.public_id).toBe('speaker-1');

    epoch$.next(1);
    request$.next({ public_id: 'speaker-2', display_name: 'Grace Hopper', engagements: [] });

    expect(component.resource()).toBeNull();
    expect(component.error()).toBe('authorization');
  });
});
