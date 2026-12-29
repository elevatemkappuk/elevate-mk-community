import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';

import { CommunityAuthService } from '../api/community-auth.service';
import { CommunityProfileResponse, CommunityProfileService } from '../api/community-profile.service';
import { API_CONFIG } from '../core/http/api-config';
import { CommunityProfilePageComponent } from './community-profile-page.component';

const profile: CommunityProfileResponse = {
  person: { first_name: 'Amina', last_name: 'Zulu', location: 'Milton Keynes' },
  community: { bio: 'Community builder', review_required: true, photo_url: null, directory_id: 'member-1', directory_visible: true, email_visible: false, mobile_visible: false },
  professional: {
    job_title: 'Designer', company: 'Elevate MK', industry: { id: 1, slug: 'technology', label: 'Technology' },
    career_stage: 'MID_CAREER', linkedin_url: 'https://www.linkedin.com/in/amina',
  },
  skills: [{ id: 1, name: 'Strategy', slug: 'strategy' }],
  interests: [],
  membership: { status: 'ACTIVE', joined_at: '2026-09-01' },
  completion: { name: true, professional_details: true, bio: true, skills: true, interests: false },
};

describe('CommunityProfilePageComponent', () => {
  let fixture: ComponentFixture<CommunityProfilePageComponent>;
  let profileService: { getProfile: ReturnType<typeof vi.fn> };
  let auth: { logout: ReturnType<typeof vi.fn> };
  let http: HttpTestingController;

  beforeEach(async () => {
    profileService = { getProfile: vi.fn(() => of(profile)) };
    auth = { logout: vi.fn(() => of(void 0)) };
    await TestBed.configureTestingModule({
      imports: [CommunityProfilePageComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_CONFIG, useValue: { apiBaseUrl: 'https://api.example.test/api/v1' } },
        { provide: CommunityProfileService, useValue: profileService },
        { provide: CommunityAuthService, useValue: auth },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(CommunityProfilePageComponent);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('renders the composed profile, completion checklist, and review banner', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('h1')?.textContent).toContain('Amina Zulu');
    expect(element.textContent).toContain('Community builder');
    expect(element.textContent).toContain('Technology');
    expect(element.textContent).toContain('Strategy');
    expect(element.textContent).toContain('Check your details');
    expect(element.textContent).toContain('Interests');
    expect(element.textContent).toContain('To add');
    expect(element.textContent).not.toContain('private@example.com');
    expect(element.textContent).not.toContain('mobile');
  });

  it('renders the approved profile banner and compact completion presentation from returned data', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.profile-banner')).not.toBeNull();
    expect(element.querySelector('.profile-banner h1')?.textContent).toContain('Amina Zulu');
    expect(element.textContent).toContain('Member since September 2026');
    expect(element.querySelector('.profile-banner app-profile-avatar .profile-avatar--placeholder')).not.toBeNull();
    expect(element.querySelector('.profile-banner a[href="/community/profile/edit"]')).not.toBeNull();
    expect(element.querySelector('.profile-banner a[href="/community/account"]')).not.toBeNull();
    expect(element.querySelector('.completion-track')?.getAttribute('aria-valuenow')).toBe('4');
    expect(element.querySelectorAll('.tag-list li').length).toBe(1);
  });

  it('renders the returned profile photo while keeping Profile Progress backend-driven', () => {
    profileService.getProfile.mockReturnValue(of({ ...profile, community: { ...profile.community, photo_url: '/api/v1/community/profile-photos/00000000-0000-0000-0000-000000000001/?context=profile' } }));
    fixture = TestBed.createComponent(CommunityProfilePageComponent);
    fixture.detectChanges();
    http.expectOne('https://api.example.test/api/v1/community/profile-photos/00000000-0000-0000-0000-000000000001/?context=profile').flush(new Blob(['image'], { type: 'image/jpeg' }));
    fixture.detectChanges();
    const image = fixture.nativeElement.querySelector('app-profile-avatar img') as HTMLImageElement;
    expect(image).not.toBeNull();
    expect(image.alt).toContain('Amina Zulu');
    expect(fixture.nativeElement.textContent).toContain('Profile completeness');
  });

  it('does not render the review banner when review is not required', () => {
    profileService.getProfile.mockReturnValue(of({ ...profile, community: { ...profile.community, review_required: false } }));
    fixture = TestBed.createComponent(CommunityProfilePageComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Check your details');
  });

  it('shows the member-facing Connect visibility state and owner link', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Your profile is visible to Community members.');
    expect(element.textContent).toContain('View Connect profile');
    expect(element.querySelector('a[href="/community/directory/member-1"]')).not.toBeNull();
  });

  it('links the member to the read-only Account and preferences page', () => {
    expect(fixture.nativeElement.querySelector('a[href="/community/account"]')?.textContent).toContain('Account & preferences');
    expect(fixture.nativeElement.querySelector('.profile-account-card')).toBeNull();
  });

  it('keeps completeness and Connect visibility in compact sidebar cards', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Profile completeness');
    expect(element.textContent).toContain('Visible to members');
    expect(element.textContent).toContain('Discoverable in Connect');
    expect(element.querySelector('.connect-status .profile-button')).not.toBeNull();
  });

  it('consolidates About, Skills and Interests without duplicate editorial headings', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.profile-content-card')).not.toBeNull();
    expect(element.querySelectorAll('.profile-content-card').length).toBe(1);
    expect(element.textContent).toContain('About');
    expect(element.textContent).not.toContain('Your Community story');
    expect(element.textContent).not.toContain('What you bring');
    expect(element.textContent).not.toContain('What inspires you');
    expect(element.textContent).toContain('Professional details');
  });

  it('shows Edit visibility without exposing the directory id when hidden', () => {
    profileService.getProfile.mockReturnValue(of({ ...profile, community: { ...profile.community, directory_visible: false } }));
    fixture = TestBed.createComponent(CommunityProfilePageComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Not discoverable in Connect');
    expect(fixture.nativeElement.textContent).toContain('Edit visibility');
    expect(fixture.nativeElement.textContent).not.toContain('member-1');
  });

  it('renders a safe load-error state', () => {
    profileService.getProfile.mockReturnValue(throwError(() => ({ status: 500, body: { detail: 'internal' } })));
    fixture = TestBed.createComponent(CommunityProfilePageComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('We couldn’t load your profile');
    expect(fixture.nativeElement.textContent).not.toContain('internal');
  });
});
