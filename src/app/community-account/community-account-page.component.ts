import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { CommunityAccountResponse, CommunityAccountService } from '../api/community-account.service';
import { CommunityAuthService } from '../api/community-auth.service';
import { CommunityHeaderComponent } from '../shared/ui/community-header/community-header.component';

type PasswordChangeForm = {
  current_password: FormControl<string>;
  new_password: FormControl<string>;
  confirm_password: FormControl<string>;
};

type MobileForm = { mobile: FormControl<string>; phone_region: FormControl<string> };
type EmailChangeForm = { new_email: FormControl<string>; current_password: FormControl<string> };
type AccountEditor = 'email' | 'mobile' | 'password' | 'recovery' | 'mobile-removal';

const numericOnly: ValidatorFn = (control): ValidationErrors | null =>
  typeof control.value === 'string' && control.value.length > 0 && /^\d+$/.test(control.value)
    ? { numericOnly: true }
    : null;

const passwordsMatch: ValidatorFn = (control): ValidationErrors | null => {
  const form = control as FormGroup<PasswordChangeForm>;
  return form.controls.new_password.value === form.controls.confirm_password.value ? null : { mismatch: true };
};

const mobileRegionRequired: ValidatorFn = (control): ValidationErrors | null => {
  const form = control as FormGroup<MobileForm>;
  return form.controls.mobile.value.trim() && !form.controls.phone_region.value ? { phoneRegionRequired: true } : null;
};

@Component({
  selector: 'app-community-account-page',
  imports: [CommunityHeaderComponent, ReactiveFormsModule, RouterLink],
  templateUrl: './community-account-page.component.html',
  styleUrl: './community-account-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommunityAccountPageComponent implements OnInit {
  private readonly accountService = inject(CommunityAccountService);
  private readonly auth = inject(CommunityAuthService);
  private readonly router = inject(Router);

  readonly account = signal<CommunityAccountResponse | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal(false);
  readonly signingOut = signal(false);
  readonly changingPassword = signal(false);
  readonly passwordEditorOpen = signal(false);
  readonly passwordSuccess = signal(false);
  readonly passwordSubmitError = signal(false);
  readonly passwordRecoveryOpen = signal(false);
  readonly passwordRecoverySubmitting = signal(false);
  readonly passwordRecoverySuccess = signal('');
  readonly passwordRecoveryError = signal(false);
  readonly showCurrentPassword = signal(false);
  readonly showNewPassword = signal(false);
  readonly showPasswordConfirmation = signal(false);
  readonly mobileEditorOpen = signal(false);
  readonly mobileRemoveConfirmationOpen = signal(false);
  readonly savingMobile = signal(false);
  readonly mobileSuccess = signal('');
  readonly mobileSubmitError = signal('');
  readonly marketingSaving = signal(false);
  readonly marketingSuccess = signal('');
  readonly marketingSubmitError = signal('');
  readonly mobileServerErrors = signal<Partial<Record<keyof MobileForm, string>>>({});
  readonly emailEditorOpen = signal(false);
  readonly emailSubmitting = signal(false);
  readonly emailSuccess = signal('');
  readonly emailSubmitError = signal('');
  readonly showEmailPassword = signal(false);
  readonly emailServerErrors = signal<Partial<Record<keyof EmailChangeForm, string>>>({});
  readonly emailSubmitAttempted = signal(false);
  readonly mobileSubmitAttempted = signal(false);
  readonly passwordSubmitAttempted = signal(false);
  readonly mobileForm = new FormGroup<MobileForm>({
    mobile: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    phone_region: new FormControl('GB', { nonNullable: true }),
  }, { validators: [mobileRegionRequired] });
  readonly phoneRegions = [{ value: 'GB', label: 'GB +44' }];
  readonly passwordServerErrors = signal<Partial<Record<keyof PasswordChangeForm, string[]>>>({});
  readonly passwordForm = new FormGroup<PasswordChangeForm>({
    current_password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    new_password: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(8), numericOnly] }),
    confirm_password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  }, { validators: [passwordsMatch] });
  readonly emailChangeForm = new FormGroup<EmailChangeForm>({
    new_email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    current_password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  ngOnInit(): void {
    this.accountService.getAccount().subscribe({
      next: (account) => { this.account.set(account); this.loading.set(false); },
      error: () => { this.loadError.set(true); this.loading.set(false); },
    });
  }

  retry(): void { this.loading.set(true); this.loadError.set(false); this.ngOnInit(); }

  signOut(): void {
    if (this.signingOut()) return;
    this.signingOut.set(true);
    this.auth.logout().subscribe({
      next: () => {
        this.signingOut.set(false);
        void this.router.navigateByUrl('/join').catch(() => this.signingOut.set(false));
      },
      error: () => this.signingOut.set(false),
    });
  }

  beginPasswordChange(): void {
    if (!this.prepareEditor('password')) return;
    this.passwordSuccess.set(false);
    this.passwordSubmitError.set(false);
    this.passwordServerErrors.set({});
    this.passwordSubmitAttempted.set(false);
    this.resetPasswordVisibility();
    this.passwordForm.reset();
    this.passwordEditorOpen.set(true);
  }

  cancelPasswordChange(): void {
    if (this.changingPassword()) return;
    this.passwordForm.reset();
    this.resetPasswordVisibility();
    this.passwordServerErrors.set({});
    this.passwordSubmitAttempted.set(false);
    this.passwordEditorOpen.set(false);
  }

  beginPasswordRecovery(): void {
    if (!this.prepareEditor('recovery')) return;
    this.passwordRecoverySuccess.set('');
    this.passwordRecoveryError.set(false);
    this.passwordRecoveryOpen.set(true);
  }

  cancelPasswordRecovery(): void {
    if (this.passwordRecoverySubmitting()) return;
    this.passwordRecoveryOpen.set(false);
    this.passwordRecoverySuccess.set('');
    this.passwordRecoveryError.set(false);
  }

  submitPasswordRecovery(): void {
    if (this.passwordRecoverySubmitting()) return;
    const email = this.account()?.email;
    if (!email) {
      this.passwordRecoveryError.set(true);
      return;
    }
    this.passwordRecoverySubmitting.set(true);
    this.passwordRecoverySuccess.set('');
    this.passwordRecoveryError.set(false);
    this.auth.requestPasswordReset(email).pipe(finalize(() => this.passwordRecoverySubmitting.set(false))).subscribe({
      next: () => this.passwordRecoverySuccess.set('If the account is eligible, a password reset email will be sent shortly.'),
      error: () => this.passwordRecoveryError.set(true),
    });
  }

  beginMobileEdit(): void {
    if (!this.prepareEditor('mobile')) return;
    this.mobileEditorOpen.set(true);
    this.mobileRemoveConfirmationOpen.set(false);
    this.mobileSuccess.set('');
    this.mobileSubmitError.set('');
    this.mobileServerErrors.set({});
    this.mobileSubmitAttempted.set(false);
    this.mobileForm.reset({ mobile: '', phone_region: 'GB' });
  }

  cancelMobileEdit(): void {
    if (this.savingMobile()) return;
    this.mobileEditorOpen.set(false);
    this.mobileServerErrors.set({});
    this.mobileSubmitError.set('');
    this.mobileSubmitAttempted.set(false);
  }

  beginEmailChange(): void {
    if (!this.prepareEditor('email')) return;
    this.emailEditorOpen.set(true);
    this.emailSuccess.set('');
    this.emailSubmitError.set('');
    this.emailServerErrors.set({});
    this.emailSubmitAttempted.set(false);
    this.showEmailPassword.set(false);
    this.emailChangeForm.reset();
  }

  cancelEmailChange(): void {
    if (this.emailSubmitting()) return;
    this.emailEditorOpen.set(false);
    this.emailSuccess.set('');
    this.emailSubmitError.set('');
    this.emailServerErrors.set({});
    this.emailSubmitAttempted.set(false);
    this.showEmailPassword.set(false);
    this.emailChangeForm.reset();
  }

  toggleEmailPassword(): void { this.showEmailPassword.update((visible) => !visible); }

  emailValidationMessages(): string[] {
    const messages = [
      this.emailFieldError('new_email') ? (this.emailServerErrors().new_email || (this.emailChangeForm.controls.new_email.hasError('required') ? 'Enter a new email address.' : this.emailChangeForm.controls.new_email.hasError('email') ? 'Enter a valid email address.' : '')) : '',
      this.emailFieldError('current_password') ? (this.emailServerErrors().current_password || (this.emailChangeForm.controls.current_password.hasError('required') ? 'Enter your current password.' : '')) : '',
      this.emailSubmitError(),
    ];
    return [...new Set(messages.filter(Boolean))];
  }

  emailFieldError(field: keyof EmailChangeForm): boolean {
    const control = this.emailChangeForm.controls[field];
    return (control.invalid && (control.touched || this.emailSubmitAttempted())) || !!this.emailServerErrors()[field];
  }

  submitEmailChange(): void {
    if (this.emailSubmitting()) return;
    this.emailServerErrors.set({});
    this.emailSubmitError.set('');
    this.emailSubmitAttempted.set(true);
    this.emailChangeForm.markAllAsTouched();
    if (this.emailChangeForm.invalid) return;
    this.emailSubmitting.set(true);
    this.accountService.requestEmailChange(this.emailChangeForm.getRawValue()).subscribe({
      next: (response) => {
        this.emailSubmitting.set(false);
        this.emailChangeForm.reset();
        this.showEmailPassword.set(false);
        this.emailEditorOpen.set(false);
        this.emailSuccess.set(response.status === 'UNCHANGED' ? 'That is already your account email.' : 'We\'ve sent a verification link to your new email address. The link expires in 60 minutes. Your account email will not change until you verify it.');
      },
      error: (error: { body?: unknown }) => {
        this.emailSubmitting.set(false);
        const body = error.body && typeof error.body === 'object' ? error.body as Record<string, unknown> : null;
        const fields = body?.['fields'];
        if (fields && typeof fields === 'object') {
          const next: Partial<Record<keyof EmailChangeForm, string>> = {};
          for (const field of ['new_email', 'current_password'] as const) {
            const messages = (fields as Record<string, unknown>)[field];
            if (Array.isArray(messages) && typeof messages[0] === 'string') next[field] = messages[0];
          }
          this.emailServerErrors.set(next);
        }
        this.emailSubmitError.set(typeof body?.['code'] === 'string' && body['code'] === 'EMAIL_CHANGE_SUPPORT_REQUIRED' ? 'Your account email details need support before they can be changed.' : typeof body?.['code'] === 'string' && body['code'] === 'EMAIL_CHANGE_UNAVAILABLE' ? 'That email address is unavailable. Please try another email address.' : 'We couldn\'t change your email right now. Please try again.');
      },
    });
  }

  saveMobile(): void {
    if (this.savingMobile()) return;
    this.mobileServerErrors.set({});
    this.mobileSubmitError.set('');
    this.mobileSubmitAttempted.set(true);
    this.mobileForm.markAllAsTouched();
    if (this.mobileForm.invalid) return;
    this.savingMobile.set(true);
    this.accountService.updateMobile(this.mobileForm.getRawValue()).subscribe({
      next: (account) => {
        this.account.set(account);
        this.savingMobile.set(false);
        this.mobileEditorOpen.set(false);
        this.mobileSuccess.set('Your mobile number has been updated.');
      },
      error: (error: { status?: number; body?: unknown }) => {
        this.savingMobile.set(false);
        this.applyMobileServerErrors(error);
      },
    });
  }

  requestMobileRemoval(): void {
    if (!this.prepareEditor('mobile-removal')) return;
    this.mobileEditorOpen.set(false);
    this.mobileRemoveConfirmationOpen.set(true);
    this.mobileSuccess.set('');
    this.mobileSubmitError.set('');
    this.mobileSubmitAttempted.set(false);
  }

  cancelMobileRemoval(): void {
    if (this.savingMobile()) return;
    this.mobileRemoveConfirmationOpen.set(false);
    this.mobileSubmitAttempted.set(false);
  }

  confirmMobileRemoval(): void {
    if (this.savingMobile()) return;
    this.savingMobile.set(true);
    this.mobileSubmitError.set('');
    this.accountService.updateMobile({ mobile: '', phone_region: '' }).subscribe({
      next: (account) => {
        this.account.set(account);
        this.savingMobile.set(false);
        this.mobileRemoveConfirmationOpen.set(false);
        this.mobileSuccess.set('Your mobile number has been removed.');
      },
      error: (error: { body?: unknown }) => {
        this.savingMobile.set(false);
        this.applyMobileServerErrors(error);
      },
    });
  }

  mobileError(field: 'mobile' | 'phone_region'): string {
    const server = this.mobileServerErrors()[field];
    if (server) return server;
    if (field === 'mobile' && this.mobileForm.controls.mobile.hasError('required')) return 'Enter a mobile number.';
    if (field === 'phone_region' && this.mobileForm.hasError('phoneRegionRequired')) return 'Choose a country for this number.';
    return '';
  }

  hasMobileError(field: 'mobile' | 'phone_region'): boolean {
    const control = this.mobileForm.controls[field];
    return (control.invalid && (control.touched || this.mobileSubmitAttempted())) || !!this.mobileServerErrors()[field] || (field === 'phone_region' && this.mobileForm.hasError('phoneRegionRequired') && (control.touched || this.mobileSubmitAttempted()));
  }

  mobileValidationMessages(): string[] {
    const messages = [
      this.hasMobileError('mobile') ? this.mobileError('mobile') : '',
      this.hasMobileError('phone_region') ? this.mobileError('phone_region') : '',
      this.mobileEditorOpen() ? this.mobileSubmitError() : '',
    ];
    return [...new Set(messages.filter(Boolean))];
  }

  submitPasswordChange(): void {
    if (this.changingPassword()) return;
    this.passwordServerErrors.set({});
    this.passwordSubmitAttempted.set(true);
    this.passwordForm.markAllAsTouched();
    if (this.passwordForm.invalid) return;
    this.changingPassword.set(true);
    const { current_password, new_password, confirm_password } = this.passwordForm.getRawValue();
    this.accountService.changePassword({ current_password, new_password, confirm_password }).subscribe({
      next: () => {
        this.changingPassword.set(false);
        this.passwordForm.reset();
        this.resetPasswordVisibility();
        this.passwordEditorOpen.set(false);
        this.passwordSuccess.set(true);
      },
      error: (error: { body?: unknown }) => {
        this.changingPassword.set(false);
        this.applyPasswordServerErrors(error.body);
        const fields = error.body && typeof error.body === 'object' ? (error.body as Record<string, unknown>)['fields'] : null;
        this.passwordSubmitError.set(!fields || typeof fields !== 'object');
      },
    });
  }

  passwordError(field: 'current_password' | 'new_password' | 'confirm_password'): string {
    const server = this.passwordServerErrors()[field]?.[0];
    const control = this.passwordForm.controls[field];
    if (server) return server;
    if (control.hasError('required')) return field === 'current_password' ? 'Enter your current password.' : field === 'new_password' ? 'Enter a new password.' : 'Confirm your new password.';
    if (field === 'new_password' && control.hasError('minlength')) return 'Use at least 8 characters.';
    if (field === 'new_password' && control.hasError('numericOnly')) return 'Do not use only numbers.';
    if (field === 'confirm_password' && this.hasPasswordMismatch()) return 'Passwords do not match.';
    return '';
  }

  hasPasswordError(field: 'current_password' | 'new_password' | 'confirm_password'): boolean {
    const control = this.passwordForm.controls[field];
    return (control.invalid && (control.touched || this.passwordSubmitAttempted())) || (this.passwordServerErrors()[field]?.length ?? 0) > 0 || (field === 'confirm_password' && this.hasPasswordMismatch() && (control.touched || this.passwordSubmitAttempted()));
  }

  passwordValidationMessages(): string[] {
    const messages: string[] = [];
    for (const field of ['current_password', 'new_password', 'confirm_password'] as const) {
      const serverMessages = this.passwordServerErrors()[field] ?? [];
      if (serverMessages.length) {
        messages.push(...serverMessages);
      } else if (this.hasPasswordError(field)) {
        messages.push(this.passwordError(field));
      }
    }
    return [...new Set(messages.filter(Boolean))];
  }

  togglePassword(field: 'current' | 'new' | 'confirmation'): void {
    if (field === 'current') this.showCurrentPassword.update((visible) => !visible);
    if (field === 'new') this.showNewPassword.update((visible) => !visible);
    if (field === 'confirmation') this.showPasswordConfirmation.update((visible) => !visible);
  }

  marketingLabel(state: CommunityAccountResponse['email_marketing']['state']): string {
    return state === 'OPTED_IN' ? 'Email updates are on' : state === 'OPTED_OUT' ? 'Email updates are off' : 'No preference set';
  }

  marketingCopy(state: CommunityAccountResponse['email_marketing']['state']): string {
    return state === 'OPTED_IN'
      ? 'You are subscribed to Elevate MK Community email updates.'
      : state === 'OPTED_OUT'
        ? 'You are not subscribed to Elevate MK Community email updates.'
        : 'You have not chosen whether to receive Elevate MK Community email updates.';
  }

  saveMarketingPreference(email_marketing: boolean): void {
    if (this.marketingSaving()) return;
    this.marketingSaving.set(true);
    this.marketingSuccess.set('');
    this.marketingSubmitError.set('');
    this.accountService.updateMarketingPreference({ email_marketing }).subscribe({
      next: (account) => {
        this.account.set(account);
        this.marketingSaving.set(false);
        this.marketingSuccess.set(email_marketing ? 'Email updates are now on.' : 'Email updates are now off.');
      },
      error: () => {
        this.marketingSaving.set(false);
        this.marketingSubmitError.set("We couldn't update your email preference right now. Please try again.");
      },
    });
  }

  onMarketingToggle(event: Event): void {
    this.saveMarketingPreference((event.target as HTMLInputElement).checked);
  }

  private hasPasswordMismatch(): boolean {
    const { new_password, confirm_password } = this.passwordForm.getRawValue();
    return !!new_password && !!confirm_password && this.passwordForm.hasError('mismatch');
  }

  private resetPasswordVisibility(): void {
    this.showCurrentPassword.set(false);
    this.showNewPassword.set(false);
    this.showPasswordConfirmation.set(false);
  }

  private prepareEditor(next: AccountEditor): boolean {
    const current = this.currentEditor();
    if (!current || current === next) return true;
    if (this.editorHasUnsavedChanges(current) && !window.confirm('Discard your unsaved changes?')) return false;
    this.closeEditors();
    return true;
  }

  private currentEditor(): AccountEditor | null {
    if (this.emailEditorOpen()) return 'email';
    if (this.mobileEditorOpen()) return 'mobile';
    if (this.passwordEditorOpen()) return 'password';
    if (this.passwordRecoveryOpen()) return 'recovery';
    if (this.mobileRemoveConfirmationOpen()) return 'mobile-removal';
    return null;
  }

  private editorHasUnsavedChanges(editor: AccountEditor): boolean {
    if (editor === 'email') return this.emailChangeForm.dirty;
    if (editor === 'mobile') return this.mobileForm.dirty;
    if (editor === 'password') return this.passwordForm.dirty;
    return false;
  }

  private closeEditors(): void {
    this.emailEditorOpen.set(false);
    this.mobileEditorOpen.set(false);
    this.passwordEditorOpen.set(false);
    this.passwordRecoveryOpen.set(false);
    this.mobileRemoveConfirmationOpen.set(false);
    this.emailChangeForm.reset();
    this.mobileForm.reset({ mobile: '', phone_region: 'GB' });
    this.passwordForm.reset();
    this.resetPasswordVisibility();
    this.emailSubmitAttempted.set(false);
    this.mobileSubmitAttempted.set(false);
    this.passwordSubmitAttempted.set(false);
    this.emailServerErrors.set({});
    this.mobileServerErrors.set({});
    this.passwordServerErrors.set({});
  }

  private applyPasswordServerErrors(body: unknown): void {
    const fields = body && typeof body === 'object' ? (body as Record<string, unknown>)['fields'] : null;
    if (!fields || typeof fields !== 'object') return;
    const next: Partial<Record<keyof PasswordChangeForm, string[]>> = {};
    for (const field of ['current_password', 'new_password', 'confirm_password'] as const) {
      const messages = (fields as Record<string, unknown>)[field];
      if (Array.isArray(messages) && messages.every((message) => typeof message === 'string') && messages.length) {
        next[field] = messages as string[];
        this.passwordForm.controls[field].setErrors({ server: true });
        this.passwordForm.controls[field].markAsTouched();
      }
    }
    this.passwordServerErrors.set(next);
  }

  private applyMobileServerErrors(error: { status?: number; body?: unknown }): void {
    const body = error.body && typeof error.body === 'object' ? error.body as Record<string, unknown> : null;
    const fields = body?.['fields'];
    if (fields && typeof fields === 'object') {
      const next: Partial<Record<keyof MobileForm, string>> = {};
      for (const field of ['mobile', 'phone_region'] as const) {
        const messages = (fields as Record<string, unknown>)[field];
        if (Array.isArray(messages) && typeof messages[0] === 'string') {
          next[field] = messages[0];
          this.mobileForm.controls[field].setErrors({ server: true });
          this.mobileForm.controls[field].markAsTouched();
        }
      }
      this.mobileServerErrors.set(next);
      return;
    }
    if (error.status === 409 && typeof body?.['detail'] === 'string') {
      this.mobileSubmitError.set(body['detail']);
    } else {
      this.mobileSubmitError.set("We couldn't update your mobile number right now. Please try again.");
    }
  }
}
