import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';

import { CommunityAuthService } from '../api/community-auth.service';
import { CommunityProfileResponse, CommunityProfileService } from '../api/community-profile.service';
import { CommunityProfileEditPageComponent } from './community-profile-edit-page.component';

const profile: CommunityProfileResponse = {
  person: { first_name: 'Amina', last_name: 'Zulu', location: 'Milton Keynes' },
  community: { bio: '', review_required: true, photo_url: null, directory_id: 'member-1', directory_visible: false, email_visible: false, mobile_visible: false },
  professional: { job_title: '', company: '', industry: null, career_stage: null, linkedin_url: '' },
  skills: [{ id: 1, name: 'Strategy', slug: 'strategy' }],
  interests: [],
  membership: { status: 'ACTIVE', joined_at: '2026-09-01' },
  completion: { name: true, professional_details: false, bio: false, skills: true, interests: false },
};

const options = {
  industries: [{ slug: 'technology', label: 'Technology' }],
  career_stages: [{ slug: 'MID_CAREER', label: 'Mid Career' }],
  skills: [{ slug: 'strategy', label: 'Strategy' }],
  interests: [{ slug: 'networking', label: 'Networking' }],
};

describe('CommunityProfileEditPageComponent', () => {
  let fixture: ComponentFixture<CommunityProfileEditPageComponent>;
  let profileService: {
    getProfile: ReturnType<typeof vi.fn>;
    getProfileOptions: ReturnType<typeof vi.fn>;
    updateProfile: ReturnType<typeof vi.fn>;
    getAttendanceVisibility: ReturnType<typeof vi.fn>;
    updateAttendanceVisibility: ReturnType<typeof vi.fn>;
    acknowledgeProfileReview: ReturnType<typeof vi.fn>;
    uploadProfilePhoto: ReturnType<typeof vi.fn>;
    removeProfilePhoto: ReturnType<typeof vi.fn>;
  };
  let authenticationEpoch$: Subject<number>;

  beforeEach(async () => {
    authenticationEpoch$ = new Subject<number>();
    profileService = {
      getProfile: vi.fn(() => of(profile)),
      getProfileOptions: vi.fn(() => of(options)),
      updateProfile: vi.fn(() => of(profile)),
      getAttendanceVisibility: vi.fn(() => of({ attendance_visible: true })),
      updateAttendanceVisibility: vi.fn(() => of({ attendance_visible: true })),
      acknowledgeProfileReview: vi.fn(() => of({ review_required: false })),
      uploadProfilePhoto: vi.fn(() => of(profile)),
      removeProfilePhoto: vi.fn(() => of(profile)),
    };
    await TestBed.configureTestingModule({
      imports: [CommunityProfileEditPageComponent],
      providers: [
        provideRouter([{ path: 'community/profile', component: CommunityProfileEditPageComponent }]),
        { provide: CommunityProfileService, useValue: profileService },
        { provide: CommunityAuthService, useValue: { authenticationEpoch$: authenticationEpoch$.asObservable(), clearCurrentUser: vi.fn(), logout: vi.fn(() => of(void 0)) } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(CommunityProfileEditPageComponent);
    fixture.detectChanges();
  });

  it('loads profile and controlled options without exposing protected account fields', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect((element.querySelector('[formControlName="first_name"]') as HTMLInputElement).value).toBe('Amina');
    expect(fixture.componentInstance.options()?.industries[0].label).toBe('Technology');
    expect(element.textContent).not.toContain('private@example.com');
    expect(element.textContent).not.toContain('Mobile');
  });

  it('uses the Profile design system for the edit page structure and actions', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('a.back-profile-link[href="/community/profile"]')).not.toBeNull();
    expect(element.querySelector('#edit-profile-title')?.textContent).toContain('Edit profile');
    expect(element.querySelectorAll('fieldset.profile-form-card').length).toBe(7);
    expect(element.querySelector('.form-actions .primary-action')).not.toBeNull();
    expect(element.querySelector('.photo-section app-profile-avatar .profile-avatar--placeholder')).not.toBeNull();
    expect(element.querySelector('.selections-card')).not.toBeNull();
    expect(element.querySelectorAll('.selections-card app-multi-select').length).toBe(2);
    expect(element.querySelector('.selections-card .selected-chip .remove-chip')).not.toBeNull();
  });

  it('constructs the documented replacement payload and can clear selections', () => {
    const component = fixture.componentInstance;
    component.toggleSelection('skills', 'strategy');
    component.form.controls.community.controls.bio.setValue('A short bio');
    component.save();
    expect(profileService.updateProfile).toHaveBeenCalledWith(expect.objectContaining({
      community: { bio: 'A short bio', directory_visible: false, email_visible: false, mobile_visible: false },
      skills: [],
      interests: [],
    }));
    expect(profileService.updateProfile.mock.calls[0][0]).not.toHaveProperty('membership');
  });

  it('keeps Connect privacy flags independent and presents discoverability context', () => {
    const component = fixture.componentInstance;
    const element = fixture.nativeElement as HTMLElement;
    component.form.controls.community.controls.directory_visible.setValue(true);
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    expect(element.textContent).toContain('Make my profile discoverable');
    expect(element.textContent).toContain('What other members can see');
    expect(element.textContent).toContain('Contact sharing');
    expect((element.querySelector('#directory-visible') as HTMLInputElement).checked).toBe(true);
    component.form.controls.community.controls.email_visible.setValue(true);
    component.form.controls.community.controls.mobile_visible.setValue(true);
    component.form.controls.community.controls.directory_visible.setValue(false);
    expect(component.form.controls.community.value).toEqual(expect.objectContaining({ directory_visible: false, email_visible: true, mobile_visible: true }));
    expect(element.textContent).toContain('Non-connected members follow this setting. Accepted connections can see it automatically.');
    expect(element.textContent).toContain('Accepted connections can see available contact details automatically while the connection is active.');
  });

  it('loads the global attendance preference separately from Connect visibility', () => {
    profileService.getAttendanceVisibility.mockReturnValue(of({ attendance_visible: false }));
    fixture = TestBed.createComponent(CommunityProfileEditPageComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect((element.querySelector('#attendance-visible') as HTMLInputElement).checked).toBe(false);
    expect(element.textContent).toContain('Show my Event attendance');
    expect(element.textContent).toContain('This is separate from whether your profile is discoverable in Connect.');
  });

  it('saves only the attendance endpoint when the global preference is the only change', () => {
    const component = fixture.componentInstance;
    component.attendanceVisibilityControl.setValue(false);
    component.attendanceVisibilityControl.markAsDirty();
    component.save();
    expect(profileService.updateProfile).not.toHaveBeenCalled();
    expect(profileService.updateAttendanceVisibility).toHaveBeenCalledWith(false);
  });

  it('can enable a stored opt-out through the dedicated endpoint', () => {
    profileService.getAttendanceVisibility.mockReturnValue(of({ attendance_visible: false }));
    fixture = TestBed.createComponent(CommunityProfileEditPageComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.attendanceVisibilityControl.setValue(true);
    component.attendanceVisibilityControl.markAsDirty();
    component.save();
    expect(profileService.updateAttendanceVisibility).toHaveBeenCalledWith(true);
  });

  it('keeps directory visibility in the existing profile request when both preferences change', () => {
    const component = fixture.componentInstance;
    component.form.controls.community.controls.directory_visible.setValue(true);
    component.form.controls.community.controls.directory_visible.markAsDirty();
    component.attendanceVisibilityControl.setValue(false);
    component.attendanceVisibilityControl.markAsDirty();
    component.save();
    expect(profileService.updateProfile).toHaveBeenCalledWith(expect.objectContaining({
      community: expect.objectContaining({ directory_visible: true }),
    }));
    expect(profileService.updateAttendanceVisibility).toHaveBeenCalledWith(false);
  });

  it('preserves the attendance draft and reports a failed preference update', () => {
    profileService.updateAttendanceVisibility.mockReturnValue(throwError(() => ({ status: 500, body: {} })));
    const component = fixture.componentInstance;
    component.attendanceVisibilityControl.setValue(false);
    component.attendanceVisibilityControl.markAsDirty();
    component.save();
    expect(component.attendanceVisibilityControl.value).toBe(false);
    expect(component.attendanceVisibilityControl.dirty).toBe(true);
    expect(component.saveError()).toContain('could not save your profile');
  });

  it('prevents duplicate attendance submissions while the first save is pending', () => {
    const pending = new Subject<{ attendance_visible: boolean }>();
    profileService.updateAttendanceVisibility.mockReturnValue(pending);
    const component = fixture.componentInstance;
    component.attendanceVisibilityControl.setValue(false);
    component.attendanceVisibilityControl.markAsDirty();
    component.save();
    component.save();
    expect(profileService.updateAttendanceVisibility).toHaveBeenCalledOnce();
    pending.next({ attendance_visible: false });
  });

  it('clears the loaded profile when the Community authentication epoch changes', () => {
    authenticationEpoch$.next(1);
    expect(fixture.componentInstance.profile()).toBeNull();
    expect(fixture.componentInstance.loadError()).toBe(true);
  });

  it('keeps profile editing available when the attendance preference cannot be loaded', () => {
    profileService.getAttendanceVisibility.mockReturnValue(throwError(() => ({ status: 403, body: {} })));
    fixture = TestBed.createComponent(CommunityProfileEditPageComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.loadError()).toBe(false);
    expect(fixture.componentInstance.attendanceReady()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Attendance visibility is unavailable');
    expect(fixture.nativeElement.querySelector('#attendance-visible')).toBeNull();
  });

  it('shows the attendance Retry-After feedback without blocking profile data', () => {
    profileService.getAttendanceVisibility.mockReturnValue(throwError(() => ({ status: 429, retryAfterSeconds: 2044, body: {} })));
    fixture = TestBed.createComponent(CommunityProfileEditPageComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.profile()).not.toBeNull();
    expect(fixture.componentInstance.loadError()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('about 35 minutes');
  });

  it('uses API privacy values without inventing a visible default', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect((element.querySelector('#directory-visible') as HTMLInputElement).checked).toBe(false);
    expect((element.querySelector('#email-visible') as HTMLInputElement).checked).toBe(false);
    expect((element.querySelector('#mobile-visible') as HTMLInputElement).checked).toBe(false);
    expect(element.querySelector('#directory-visible')?.getAttribute('aria-describedby')).toBe('directory-visible-help');
  });

  it('renders all switch states from the API response', () => {
    profileService.getProfile.mockReturnValue(of({ ...profile, community: { ...profile.community, directory_visible: true, email_visible: true, mobile_visible: true } }));
    fixture = TestBed.createComponent(CommunityProfileEditPageComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect((element.querySelector('#directory-visible') as HTMLInputElement).checked).toBe(true);
    expect((element.querySelector('#email-visible') as HTMLInputElement).checked).toBe(true);
    expect((element.querySelector('#mobile-visible') as HTMLInputElement).checked).toBe(true);
  });

  it('preserves contact preferences when discoverability is turned off', () => {
    const visibleProfile = { ...profile, community: { ...profile.community, directory_visible: true, email_visible: true, mobile_visible: true } };
    profileService.getProfile.mockReturnValue(of(visibleProfile));
    fixture = TestBed.createComponent(CommunityProfileEditPageComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.form.controls.community.controls.directory_visible.setValue(false);
    component.form.controls.community.controls.directory_visible.markAsDirty();
    component.save();
    expect(profileService.updateProfile).toHaveBeenCalledWith(expect.objectContaining({
      community: { bio: '', directory_visible: false, email_visible: true, mobile_visible: true },
    }));
  });

  it('fails safely when the API omits required privacy values', () => {
    profileService.getProfile.mockReturnValue(of({ ...profile, community: { ...profile.community, directory_visible: undefined as unknown as boolean } }));
    fixture = TestBed.createComponent(CommunityProfileEditPageComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.loadError()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain("couldn’t load your profile");
  });

  it('does not acknowledge when PATCH fails', () => {
    profileService.updateProfile.mockReturnValue(throwError(() => ({ status: 400, body: { detail: 'Invalid profile' } })));
    fixture.componentInstance.form.controls.community.controls.bio.setValue('Updated bio');
    fixture.componentInstance.form.controls.community.controls.bio.markAsDirty();
    fixture.componentInstance.save();
    expect(profileService.acknowledgeProfileReview).not.toHaveBeenCalled();
    expect(fixture.componentInstance.saveError()).toContain('Invalid profile');
  });

  it('shows Upload photo without Remove photo when no photo exists', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Upload photo');
    expect(element.textContent).not.toContain('Remove photo');
  });

  it('validates client file type and exact 5 MiB boundary before upload', () => {
    const component = fixture.componentInstance;
    const input = fixture.nativeElement.querySelector('#photoInput') as HTMLInputElement;
    const invalid = new File(['x'], 'avatar.gif', { type: 'image/gif' });
    Object.defineProperty(input, 'files', { value: [invalid], configurable: true });
    input.dispatchEvent(new Event('change'));
    expect(component.photoError()).toContain('JPEG, PNG or WebP');
    expect(profileService.uploadProfilePhoto).not.toHaveBeenCalled();

    const boundary = new File(['x'], 'avatar.jpg', { type: 'image/jpeg' });
    Object.defineProperty(boundary, 'size', { value: 5 * 1024 * 1024 });
    Object.defineProperty(input, 'files', { value: [boundary], configurable: true });
    input.dispatchEvent(new Event('change'));
    expect(profileService.uploadProfilePhoto).toHaveBeenCalledWith(boundary);
  });

  it('updates the profile after upload and removes it through the dedicated API', () => {
    const component = fixture.componentInstance;
    const uploaded = { ...profile, community: { ...profile.community, photo_url: 'https://example.test/photo.jpg?signature=temporary' } };
    profileService.uploadProfilePhoto.mockReturnValue(of(uploaded));
    const input = fixture.nativeElement.querySelector('#photoInput') as HTMLInputElement;
    const file = new File(['photo'], 'avatar.webp', { type: 'image/webp' });
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));
    expect(component.profile()?.community.photo_url).toContain('signature=temporary');

    profileService.removeProfilePhoto.mockReturnValue(of({ ...profile, community: { ...profile.community, photo_url: null } }));
    component.removePhoto();
    expect(profileService.removeProfilePhoto).toHaveBeenCalledOnce();
    expect(component.profile()?.community.photo_url).toBeNull();
  });

  it('shows Change and Remove for an existing photo and preserves it when upload fails', () => {
    const component = fixture.componentInstance;
    const currentPhoto = 'https://example.test/current.jpg?signature=temporary';
    component.profile.set({ ...profile, community: { ...profile.community, photo_url: currentPhoto } });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Change photo');
    expect(fixture.nativeElement.textContent).toContain('Remove photo');

    profileService.uploadProfilePhoto.mockReturnValue(throwError(() => ({ status: 400, body: { photo: ['Upload a valid image.'] } })));
    const input = fixture.nativeElement.querySelector('#photoInput') as HTMLInputElement;
    const file = new File(['photo'], 'avatar.jpg', { type: 'image/jpeg' });
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));
    expect(component.profile()?.community.photo_url).toBe(currentPhoto);
    expect(component.photoError()).toBe('Upload a valid image.');
  });
});
