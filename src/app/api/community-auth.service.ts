import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, of, Subject, throwError } from 'rxjs';
import { catchError, map, shareReplay, switchMap, tap } from 'rxjs/operators';

import { API_CONFIG } from '../core/http/api-config';
import { clearCommunityCsrfToken, setCommunityCsrfToken } from '../core/http/community-http.interceptors';

export interface CommunityUser { id: number; first_name: string; last_name: string; }
export interface CommunityApiError { status: number; body: unknown; retryAfterSeconds?: number; }
export interface CommunityActivationResponse extends CommunityUser {}
export interface CommunityActivationCheckResponse { usable: true; }
export interface CommunityPasswordResetRequest { detail: string; }
export interface CommunityPasswordResetConfirmRequest { detail: string; }
export interface CommunityEmailChangeVerificationResponse { status: 'EMAIL_UPDATED'; detail: string; }
interface CsrfBootstrapResponse { csrf_token: string; }

@Injectable({ providedIn: 'root' })
export class CommunityAuthService {
  private readonly http = inject(HttpClient);
  private readonly apiConfig = inject(API_CONFIG);
  private csrfBootstrap$: Observable<void> | null = null;
  private currentUserRequest$: Observable<CommunityUser | null> | null = null;
  private authenticationEpoch = 0;
  private readonly authenticationEpochChanges = new Subject<number>();
  readonly authenticationEpoch$ = this.authenticationEpochChanges.asObservable();

  getAuthenticationEpoch(): number { return this.authenticationEpoch; }

  private advanceAuthenticationEpoch(): number { this.authenticationEpoch += 1; this.authenticationEpochChanges.next(this.authenticationEpoch); return this.authenticationEpoch; }

  readonly currentUser = signal<CommunityUser | null>(null);
  readonly sessionLoaded = signal(false);

  bootstrapCsrf(): Observable<void> {
    if (!this.csrfBootstrap$) {
      this.csrfBootstrap$ = this.http.get<CsrfBootstrapResponse>(`${this.apiConfig.apiBaseUrl}/auth/csrf/`, { withCredentials: true }).pipe(
        tap(({ csrf_token }) => setCommunityCsrfToken(csrf_token)),
        map(() => void 0),
        shareReplay({ bufferSize: 1, refCount: false }),
        catchError((error: unknown) => { this.csrfBootstrap$ = null; return throwError(() => this.toApiError(error)); }),
      );
    }
    return this.csrfBootstrap$;
  }

  private refreshCsrf(): Observable<void> {
    this.csrfBootstrap$ = null;
    return this.bootstrapCsrf();
  }

  loadCurrentUser(): Observable<CommunityUser | null> {
    if (!this.currentUserRequest$) {
      const requestEpoch = this.authenticationEpoch;
      this.currentUserRequest$ = this.http.get<CommunityUser>(`${this.apiConfig.apiBaseUrl}/community/me/`).pipe(
        map((user) => {
          if (requestEpoch !== this.authenticationEpoch) {
            return null;
          }
          this.currentUser.set(user);
          this.sessionLoaded.set(true);
          return user;
        }),
        catchError((error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 401) {
            if (requestEpoch === this.authenticationEpoch) {
              this.currentUser.set(null);
              this.sessionLoaded.set(true);
            }
            return of(null);
          }
          if (requestEpoch === this.authenticationEpoch) {
            this.currentUserRequest$ = null;
          }
          return throwError(() => this.toApiError(error));
        }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    }
    return this.currentUserRequest$;
  }

  setCurrentUser(user: CommunityUser): void {
    this.advanceAuthenticationEpoch();
    this.currentUser.set(user);
    this.sessionLoaded.set(true);
    this.currentUserRequest$ = of(user);
  }

  login(email: string, password: string): Observable<CommunityUser> {
    const loginEpoch = this.advanceAuthenticationEpoch();
    return this.bootstrapCsrf().pipe(
      switchMap(() => this.http.post<CommunityUser>(
        `${this.apiConfig.apiBaseUrl}/community/login/`,
        { email, password },
        { withCredentials: true },
      )),
      switchMap((user) => this.refreshCsrf().pipe(map(() => user))),
      tap((user) => {
        if (loginEpoch === this.authenticationEpoch) {
          this.currentUser.set(user);
          this.sessionLoaded.set(true);
          this.currentUserRequest$ = of(user);
        }
      }),
      catchError((error: unknown) => throwError(() => this.toApiError(error))),
    );
  }

  checkActivation(invitationId: string, token: string): Observable<CommunityActivationCheckResponse> {
    return this.http.get<CommunityActivationCheckResponse>(
      `${this.apiConfig.apiBaseUrl}/community/activate/${encodeURIComponent(invitationId)}/${encodeURIComponent(token)}/`,
      { withCredentials: true },
    ).pipe(catchError((error: unknown) => throwError(() => this.toApiError(error))));
  }

  activate(invitationId: string, token: string, password: string, confirmPassword: string): Observable<CommunityActivationResponse> {
    const activationEpoch = this.advanceAuthenticationEpoch();
    return this.bootstrapCsrf().pipe(
      switchMap(() => this.http.post<CommunityActivationResponse>(
        `${this.apiConfig.apiBaseUrl}/community/activate/${encodeURIComponent(invitationId)}/${encodeURIComponent(token)}/`,
        { password, confirm_password: confirmPassword }, { withCredentials: true },
      )),
      switchMap((user) => this.refreshCsrf().pipe(map(() => user))),
      tap((user) => {
        if (activationEpoch === this.authenticationEpoch) {
          this.currentUser.set(user);
          this.sessionLoaded.set(true);
          this.currentUserRequest$ = of(user);
        }
      }),
      catchError((error: unknown) => throwError(() => this.toApiError(error))),
    );
  }

  requestPasswordReset(email: string): Observable<CommunityPasswordResetRequest> {
    return this.bootstrapCsrf().pipe(
      switchMap(() => this.http.post<CommunityPasswordResetRequest>(
        `${this.apiConfig.apiBaseUrl}/community/password-reset/`, { email }, { withCredentials: true },
      )),
      catchError((error: unknown) => throwError(() => this.toApiError(error))),
    );
  }

  confirmPasswordReset(uid: string, token: string, password: string, confirmPassword: string): Observable<CommunityPasswordResetConfirmRequest> {
    return this.bootstrapCsrf().pipe(
      switchMap(() => this.http.post<CommunityPasswordResetConfirmRequest>(
        `${this.apiConfig.apiBaseUrl}/community/password-reset/confirm/`,
        { uid, token, new_password: password, confirm_password: confirmPassword },
        { withCredentials: true },
      )),
      tap(() => this.clearCurrentUser()),
      catchError((error: unknown) => throwError(() => this.toApiError(error))),
    );
  }

  verifyEmailChange(requestId: string, token: string): Observable<CommunityEmailChangeVerificationResponse> {
    return this.bootstrapCsrf().pipe(
      switchMap(() => this.http.post<CommunityEmailChangeVerificationResponse>(
        `${this.apiConfig.apiBaseUrl}/community/account/email-change/verify/`,
        { request_id: requestId, token },
        { withCredentials: true },
      )),
      catchError((error: unknown) => throwError(() => this.toApiError(error))),
    );
  }

  clearCurrentUser(): void {
    this.advanceAuthenticationEpoch();
    this.csrfBootstrap$ = null;
    clearCommunityCsrfToken();
    this.currentUser.set(null);
    this.sessionLoaded.set(true);
    this.currentUserRequest$ = of(null);
  }

  logout(): Observable<void> {
    this.clearCurrentUser();
    return this.bootstrapCsrf().pipe(
      switchMap(() => this.http.post<void>(`${this.apiConfig.apiBaseUrl}/auth/logout/`, {}, { withCredentials: true })),
      tap(() => this.clearCurrentUser()),
      catchError((error: unknown) => {
        // The API invalidates the session before reporting an audit-store failure.
        // Clear local identity too, so a failed response cannot retain a stale session.
        this.clearCurrentUser();
        return throwError(() => this.toApiError(error));
      }),
    );
  }

  private toApiError(error: unknown): CommunityApiError {
    if (!(error instanceof HttpErrorResponse)) return { status: 0, body: null };
    const retryAfter = error.headers.get('Retry-After');
    const retryAfterSeconds = retryAfter && /^\d+$/.test(retryAfter) ? Number(retryAfter) : undefined;
    return { status: error.status, body: error.error, retryAfterSeconds };
  }
}
