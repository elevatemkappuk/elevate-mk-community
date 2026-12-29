import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_CONFIG } from '../../../core/http/api-config';

import { ProfileAvatarComponent } from './profile-avatar.component';

describe('ProfileAvatarComponent', () => {
  const profilePhotoUrl = '/api/v1/community/profile-photos/00000000-0000-0000-0000-000000000001/?context=profile';
  let fixture: ComponentFixture<ProfileAvatarComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProfileAvatarComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_CONFIG, useValue: { apiBaseUrl: 'https://api.example.test/api/v1' } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ProfileAvatarComponent);
    http = TestBed.inject(HttpTestingController);
    fixture.componentInstance.initials = 'AZ';
    fixture.componentInstance.altText = "Amina Zulu's profile photo";
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  it('renders initials when no photo URL is supplied', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('AZ');
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
  });

  it('renders a photo with useful alt text when available', () => {
    const createObjectUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:profile-photo');
    fixture.componentRef.setInput('photoUrl', profilePhotoUrl);
    fixture.detectChanges();
    const request = http.expectOne('https://api.example.test/api/v1/community/profile-photos/00000000-0000-0000-0000-000000000001/?context=profile');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.responseType).toBe('blob');
    request.flush(new Blob(['image'], { type: 'image/jpeg' }));
    fixture.detectChanges();
    const image = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(image.alt).toBe("Amina Zulu's profile photo");
    expect(image.src).toContain('blob:');
    expect(createObjectUrl).toHaveBeenCalledOnce();
  });

  it('rejects untrusted external photo URLs and keeps the initials fallback', () => {
    fixture.componentRef.setInput('photoUrl', 'https://storage.example.test/private/photo.jpg?signature=legacy');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('AZ');
    http.expectNone(() => true);
  });

  it('marks the hero variant without changing the default avatar API', () => {
    fixture.componentInstance.size = 'hero';
    fixture.detectChanges();

    expect(fixture.nativeElement.classList.contains('profile-avatar--hero')).toBe(true);
    expect(fixture.nativeElement.querySelector('.profile-avatar').classList.contains('profile-avatar--hero')).toBe(true);
  });

  it('supports a compact card variant without changing the hero footprint', () => {
    fixture.componentRef.setInput('size', 'compact');
    fixture.detectChanges();

    expect(fixture.nativeElement.classList.contains('profile-avatar--compact')).toBe(true);
    expect(fixture.nativeElement.querySelector('.profile-avatar').classList.contains('profile-avatar--compact')).toBe(true);
  });

  it('supports a detail profile variant without changing the hero footprint', () => {
    fixture.componentRef.setInput('size', 'detail');
    fixture.detectChanges();

    expect(fixture.nativeElement.classList.contains('profile-avatar--detail')).toBe(true);
    expect(fixture.nativeElement.querySelector('.profile-avatar').classList.contains('profile-avatar--detail')).toBe(true);
  });

  it('falls back to initials when the protected API image fails', () => {
    fixture.componentRef.setInput('photoUrl', profilePhotoUrl);
    fixture.detectChanges();
    http.expectOne('https://api.example.test/api/v1/community/profile-photos/00000000-0000-0000-0000-000000000001/?context=profile').flush(new Blob(['image'], { type: 'image/jpeg' }));
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('img') as HTMLImageElement).dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('AZ');
    expect(fixture.componentInstance.photoUrl).toBe(profilePhotoUrl);
  });

  it('does not let a stale response recreate a replaced photo', () => {
    const createObjectUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:current-photo');
    fixture.componentRef.setInput('photoUrl', profilePhotoUrl);
    fixture.detectChanges();
    const first = http.expectOne('https://api.example.test/api/v1/community/profile-photos/00000000-0000-0000-0000-000000000001/?context=profile');

    fixture.componentRef.setInput('photoUrl', '/api/v1/community/profile-photos/00000000-0000-0000-0000-000000000002/?context=profile');
    fixture.detectChanges();
    const second = http.expectOne('https://api.example.test/api/v1/community/profile-photos/00000000-0000-0000-0000-000000000002/?context=profile');

    first.flush(new Blob(['stale'], { type: 'image/jpeg' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('img')).toBeNull();

    second.flush(new Blob(['current'], { type: 'image/jpeg' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('img')).not.toBeNull();
    expect(createObjectUrl).toHaveBeenCalledOnce();
  });

  it('revokes the object URL when the photo is cleared or the component is destroyed', () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:profile-photo');
    const revokeObjectUrl = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    fixture.componentRef.setInput('photoUrl', profilePhotoUrl);
    fixture.detectChanges();
    http.expectOne('https://api.example.test/api/v1/community/profile-photos/00000000-0000-0000-0000-000000000001/?context=profile').flush(new Blob(['image'], { type: 'image/jpeg' }));
    fixture.detectChanges();

    fixture.componentRef.setInput('photoUrl', null);
    fixture.detectChanges();
    expect(revokeObjectUrl).toHaveBeenCalledWith('blob:profile-photo');
  });
});
