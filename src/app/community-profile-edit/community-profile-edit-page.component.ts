import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, OnInit, ViewChild, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormControl, FormGroup, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, of, Subscription } from 'rxjs';

import {
  CommunityProfileOptions,
  CommunityProfilePatch,
  CommunityProfileResponse,
  CommunityProfileService,
} from '../api/community-profile.service';
import { CommunityApiError, CommunityAuthService } from '../api/community-auth.service';
import { CommunityHeaderComponent } from '../shared/ui/community-header/community-header.component';
import { NotificationService } from '../shared/ui/notifications/notification.service';
import { SelectComponent, SelectOption } from '../shared/ui/select/select.component';
import { MultiSelectComponent } from '../shared/ui/multi-select/multi-select.component';
import { ProfileAvatarComponent } from '../shared/ui/profile-avatar/profile-avatar.component';

type ProfileForm = FormGroup<{
  person: FormGroup<{
    first_name: FormControl<string>;
    last_name: FormControl<string>;
    location: FormControl<string>;
  }>;
  community: FormGroup<{
    bio: FormControl<string>;
    directory_visible: FormControl<boolean | null>;
    email_visible: FormControl<boolean | null>;
    mobile_visible: FormControl<boolean | null>;
  }>;
  professional: FormGroup<{
    job_title: FormControl<string>;
    company: FormControl<string>;
    industry: FormControl<string>;
    career_stage: FormControl<string>;
    linkedin_url: FormControl<string>;
  }>;
  skills: FormControl<string[]>;
  interests: FormControl<string[]>;
}>;

@Component({
  selector: 'app-community-profile-edit-page',
  imports: [ReactiveFormsModule, RouterLink, CommunityHeaderComponent, SelectComponent, MultiSelectComponent, ProfileAvatarComponent],
  templateUrl: './community-profile-edit-page.component.html',
  styleUrl: './community-profile-edit-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommunityProfileEditPageComponent implements OnInit, OnDestroy {
  private readonly profileService = inject(CommunityProfileService);
  private readonly auth = inject(CommunityAuthService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);

  readonly form: ProfileForm = new FormGroup({
    person: new FormGroup({
      first_name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(150)] }),
      last_name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(150)] }),
      location: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(255)] }),
    }),
    community: new FormGroup({
      bio: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(400)] }),
      directory_visible: new FormControl<boolean | null>(null),
      email_visible: new FormControl<boolean | null>(null),
      mobile_visible: new FormControl<boolean | null>(null),
    }),
    professional: new FormGroup({
      job_title: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(255)] }),
      company: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(255)] }),
      industry: new FormControl('', { nonNullable: true }),
      career_stage: new FormControl('', { nonNullable: true }),
      linkedin_url: new FormControl('', { nonNullable: true, validators: [Validators.pattern(/^$|^https?:\/\/.+/i)] }),
    }),
    skills: new FormControl<string[]>([], { nonNullable: true }),
    interests: new FormControl<string[]>([], { nonNullable: true }),
  });

  readonly profile = signal<CommunityProfileResponse | null>(null);
  readonly options = signal<CommunityProfileOptions | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal(false);
  readonly loadErrorMessage = signal('');
  readonly saving = signal(false);
  readonly saveError = signal<string | null>(null);
  readonly reviewAcknowledgement = signal(false);
  readonly reviewContext = signal(false);
  readonly signingOut = signal(false);
  readonly uploadingPhoto = signal(false);
  readonly removingPhoto = signal(false);
  readonly photoError = signal<string | null>(null);
  readonly attendanceVisibilityControl = new FormControl(true, { nonNullable: true });
  readonly attendanceLoading = signal(true);
  readonly attendanceReady = signal(false);
  readonly attendanceError = signal<string | null>(null);
  private authEpochSubscription?: Subscription;

  @ViewChild('photoInput') private photoInput?: ElementRef<HTMLInputElement>;

  ngOnInit(): void {
    this.authEpochSubscription?.unsubscribe();
    this.authEpochSubscription = this.auth.authenticationEpoch$.subscribe(() => {
      this.profile.set(null);
      this.options.set(null);
      this.loading.set(false);
      this.attendanceLoading.set(false);
      this.attendanceReady.set(false);
      this.attendanceError.set('Your session or Community eligibility is no longer available.');
      this.saving.set(false);
      this.loadError.set(true);
    });
    this.attendanceLoading.set(true);
    this.attendanceReady.set(false);
    this.attendanceError.set(null);
    this.reviewContext.set(history.state?.review === true);
    forkJoin({ profile: this.profileService.getProfile(), options: this.profileService.getProfileOptions() }).subscribe({
      next: ({ profile, options }) => {
        if (!this.hasPrivacyValues(profile)) {
          this.loadError.set(true);
          this.loading.set(false);
          return;
        }
        this.profile.set(profile);
        this.options.set(options);
        this.form.patchValue({
          person: profile.person,
          community: {
            bio: profile.community.bio,
            directory_visible: profile.community.directory_visible,
            email_visible: profile.community.email_visible,
            mobile_visible: profile.community.mobile_visible,
          },
          professional: {
            job_title: profile.professional.job_title,
            company: profile.professional.company,
            industry: profile.professional.industry?.slug ?? '',
            career_stage: profile.professional.career_stage ?? '',
            linkedin_url: profile.professional.linkedin_url,
          },
          skills: profile.skills.map((item) => item.slug),
          interests: profile.interests.map((item) => item.slug),
        });
        this.loading.set(false);
      },
      error: (error) => {
        if (error?.status === 401) this.auth.clearCurrentUser();
        this.loadError.set(true);
        this.loadErrorMessage.set(this.loadMessage(error));
        this.loading.set(false);
      },
    });
    this.loadAttendanceVisibility();
  }

  ngOnDestroy(): void { this.authEpochSubscription?.unsubscribe(); }

  retryAttendanceVisibility(): void {
    if (this.attendanceLoading() || this.saving()) return;
    this.loadAttendanceVisibility();
  }

  private loadAttendanceVisibility(): void {
    this.attendanceLoading.set(true);
    this.attendanceReady.set(false);
    this.attendanceError.set(null);
    this.profileService.getAttendanceVisibility().subscribe({
      next: (attendance) => {
        this.attendanceVisibilityControl.setValue(attendance.attendance_visible, { emitEvent: false });
        this.attendanceVisibilityControl.markAsPristine();
        this.attendanceReady.set(true);
        this.attendanceLoading.set(false);
      },
      error: (error: CommunityApiError) => {
        if (error.status === 401 || error.status === 403) this.auth.clearCurrentUser();
        this.attendanceReady.set(false);
        this.attendanceLoading.set(false);
        this.attendanceError.set(this.attendanceMessage(error));
      },
    });
  }

  private hasPrivacyValues(profile: CommunityProfileResponse): boolean {
    return [profile.community.directory_visible, profile.community.email_visible, profile.community.mobile_visible]
      .every((value) => typeof value === 'boolean');
  }

  get industryOptions(): SelectOption[] { return (this.options()?.industries ?? []).map(this.toSelectOption); }
  get careerStageOptions(): SelectOption[] { return (this.options()?.career_stages ?? []).map(this.toSelectOption); }
  get skillOptions(): SelectOption[] { return (this.options()?.skills ?? []).map(this.toSelectOption); }
  get interestOptions(): SelectOption[] { return (this.options()?.interests ?? []).map(this.toSelectOption); }

  isSelected(field: 'skills' | 'interests', slug: string): boolean { return this.form.controls[field].value.includes(slug); }

  toggleSelection(field: 'skills' | 'interests', slug: string): void {
    const control = this.form.controls[field];
    const selected = control.value;
    control.setValue(selected.includes(slug) ? selected.filter((value) => value !== slug) : [...selected, slug]);
    control.markAsDirty();
  }

  save(): void {
    if (this.saving() || this.loading()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const value = this.form.getRawValue();
    const { directory_visible, email_visible, mobile_visible } = value.community;
    if (directory_visible === null || email_visible === null || mobile_visible === null) {
      this.saveError.set('We could not confirm your Connect privacy settings. Please reload your profile and try again.');
      return;
    }
    const attendanceChanged = this.attendanceReady() && this.attendanceVisibilityControl.dirty;
    const profileChanged = this.form.dirty;
    if (!profileChanged && !attendanceChanged) return;
    this.saving.set(true);
    this.saveError.set(null);
    const payload: CommunityProfilePatch = {
      person: value.person,
      community: { bio: value.community.bio, directory_visible, email_visible, mobile_visible },
      professional: {
        ...value.professional,
        industry: value.professional.industry || null,
        career_stage: value.professional.career_stage || null,
      },
      skills: value.skills,
      interests: value.interests,
    };
    const profileRequest = profileChanged
      ? this.profileService.updateProfile(payload)
      : of(this.profile());
    profileRequest.subscribe({
      next: (profile) => {
        if (profile) this.profile.set(profile);
        if (profileChanged) this.form.markAsPristine();
        if (attendanceChanged) {
          this.profileService.updateAttendanceVisibility(this.attendanceVisibilityControl.value).subscribe({
            next: (attendance) => {
              this.attendanceVisibilityControl.setValue(attendance.attendance_visible, { emitEvent: false });
              this.attendanceVisibilityControl.markAsPristine();
              this.afterSave(profile ?? this.profile());
            },
            error: (error) => {
              if (error?.status === 401) this.auth.clearCurrentUser();
              this.saving.set(false);
              this.saveError.set(this.apiMessage(error));
            },
          });
          return;
        }
        this.afterSave(profile ?? this.profile());
      },
      error: (error) => { this.saving.set(false); this.saveError.set(this.apiMessage(error)); },
    });
  }

  private afterSave(profile: CommunityProfileResponse | null): void {
    if (!profile) {
      this.saving.set(false);
      this.saveError.set('We could not confirm your profile settings. Please reload your profile and try again.');
      return;
    }
    if (this.reviewAcknowledgement() && profile.community.review_required) {
      this.profileService.acknowledgeProfileReview().subscribe({
        next: () => {
          this.notifications.success('Your profile has been saved and reviewed.');
          this.router.navigateByUrl('/community/profile');
        },
        error: () => {
          this.saving.set(false);
          this.profile.set(profile);
          this.saveError.set('Your profile was saved, but we could not confirm the review. Please try again.');
        },
      });
      return;
    }
    this.notifications.success('Your profile has been saved.');
    this.router.navigateByUrl('/community/profile');
  }

  cancel(): void { this.router.navigateByUrl('/community/profile'); }

  validationMessages(): string[] {
    const person = this.form.controls.person.controls;
    const linkedin = this.form.controls.professional.controls.linkedin_url;
    const messages = [
      person.first_name.invalid && person.first_name.touched ? 'First name is required.' : '',
      person.last_name.invalid && person.last_name.touched ? 'Last name is required.' : '',
      linkedin.invalid && linkedin.touched ? 'Enter a valid http or https URL.' : '',
      this.saveError() ?? '',
    ];
    return [...new Set(messages.filter(Boolean))];
  }

  signOut(): void {
    if (this.signingOut()) return;
    this.signingOut.set(true);
    this.auth.logout().subscribe({ next: () => this.router.navigateByUrl('/join'), error: () => this.signingOut.set(false) });
  }

  retry(): void { this.loading.set(true); this.loadError.set(false); this.loadErrorMessage.set(''); this.ngOnInit(); }

  private loadMessage(error: { status?: number; retryAfterSeconds?: number }): string {
    if (error?.status === 429) {
      const seconds = error.retryAfterSeconds;
      if (seconds && seconds >= 60) {
        const minutes = Math.ceil(seconds / 60);
        return `Community requests are temporarily limited. Please try again in about ${minutes} minute${minutes === 1 ? '' : 's'}.`;
      }
      return 'Community requests are temporarily limited. Please try again shortly.';
    }
    return 'We could not load your profile. Please try again.';
  }

  private attendanceMessage(error: CommunityApiError): string {
    if (error.status === 429) {
      const seconds = error.retryAfterSeconds;
      if (seconds && seconds >= 60) {
        const minutes = Math.ceil(seconds / 60);
        return `Attendance visibility requests are temporarily limited. Please try again in about ${minutes} minute${minutes === 1 ? '' : 's'}.`;
      }
      return 'Attendance visibility requests are temporarily limited. Please try again shortly.';
    }
    if (error.status === 401 || error.status === 403) return 'Attendance visibility is unavailable for this session.';
    return 'We could not load your attendance preference. You can retry without losing profile changes.';
  }

  onPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const photo = input.files?.[0];
    input.value = '';
    if (!photo || this.uploadingPhoto() || this.removingPhoto()) return;

    const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (photo.type && !allowedTypes.has(photo.type.toLowerCase())) {
      this.photoError.set('Please choose a JPEG, PNG or WebP image.');
      return;
    }
    if (photo.size > 5 * 1024 * 1024) {
      this.photoError.set('Profile photos must be 5 MB or smaller.');
      return;
    }

    this.uploadingPhoto.set(true);
    this.photoError.set(null);
    this.profileService.uploadProfilePhoto(photo).subscribe({
      next: (profile) => { this.profile.set(profile); this.uploadingPhoto.set(false); this.resetPhotoInput(); },
      error: (error) => { this.uploadingPhoto.set(false); this.photoError.set(this.photoMessage(error)); },
    });
  }

  removePhoto(): void {
    if (this.uploadingPhoto() || this.removingPhoto() || !this.profile()?.community.photo_url) return;
    this.removingPhoto.set(true);
    this.photoError.set(null);
    this.profileService.removeProfilePhoto().subscribe({
      next: (profile) => { this.profile.set(profile); this.removingPhoto.set(false); },
      error: (error) => { this.removingPhoto.set(false); this.photoError.set(this.photoMessage(error)); },
    });
  }

  private readonly toSelectOption = (item: { slug: string; label: string }): SelectOption => ({ value: item.slug, label: item.label });

  private apiMessage(error: { body?: unknown }): string {
    const body = error?.body as { detail?: string } | null;
    return body?.detail || 'We could not save your profile. Please check the highlighted fields and try again.';
  }

  private photoMessage(error: { body?: unknown }): string {
    const body = error?.body as { photo?: string[]; detail?: string } | null;
    return body?.photo?.[0] || body?.detail || 'We could not update your profile photo. Please try again.';
  }

  private resetPhotoInput(): void {
    if (this.photoInput) this.photoInput.nativeElement.value = '';
  }
}
