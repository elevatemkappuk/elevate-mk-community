import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { ProfileAvatarComponent } from './profile-avatar.component';

describe('ProfileAvatarComponent', () => {
  let fixture: ComponentFixture<ProfileAvatarComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProfileAvatarComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    fixture = TestBed.createComponent(ProfileAvatarComponent);
    http = TestBed.inject(HttpTestingController);
    fixture.componentInstance.initials = 'AZ';
    fixture.componentInstance.altText = "Amina Zulu's profile photo";
  });

  afterEach(() => http.verify());

  it('renders initials when no photo URL is supplied', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('AZ');
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
  });

  it('renders a photo with useful alt text when available', () => {
    fixture.componentInstance.photoUrl = 'https://example.test/photo.jpg?signature=temporary';
    fixture.detectChanges();
    http.expectOne('https://example.test/photo.jpg?signature=temporary').flush(new Blob(['image'], { type: 'image/jpeg' }));
    fixture.detectChanges();
    const image = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(image.alt).toBe("Amina Zulu's profile photo");
    expect(image.src).toContain('blob:');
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
    fixture.componentInstance.photoUrl = 'https://example.test/photo.jpg?signature=temporary';
    fixture.detectChanges();
    http.expectOne('https://example.test/photo.jpg?signature=temporary').flush(new Blob(['image'], { type: 'image/jpeg' }));
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('img') as HTMLImageElement).dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('AZ');
    expect(fixture.componentInstance.photoUrl).toContain('signature=temporary');
  });
});
