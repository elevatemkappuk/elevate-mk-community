import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';

import { CommunityAuthService } from '../../api/community-auth.service';
import { API_CONFIG } from './api-config';

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
let csrfToken: string | null = null;

export function setCommunityCsrfToken(token: string): void {
  csrfToken = token;
}

export function clearCommunityCsrfToken(): void {
  csrfToken = null;
}

function currentOrigin(): string {
  return typeof window === 'undefined' ? 'http://localhost' : window.location.origin;
}

export function isCommunityApiUrl(requestUrl: string, configuredApiBaseUrl: string): boolean {
  try {
    const base = new URL(configuredApiBaseUrl, currentOrigin());
    const candidate = new URL(requestUrl, currentOrigin());
    if (base.origin !== candidate.origin) {
      return false;
    }
    const basePath = base.pathname.replace(/\/+$/, '') || '/';
    const candidatePath = candidate.pathname.replace(/\/+$/, '') || '/';
    return candidatePath === basePath || candidatePath.startsWith(`${basePath}/`);
  } catch {
    return false;
  }
}

export const communityCredentialsInterceptor: HttpInterceptorFn = (request, next) => {
  const { apiBaseUrl } = inject(API_CONFIG);

  if (!isCommunityApiUrl(request.url, apiBaseUrl)) {
    return next(request);
  }

  const token = csrfToken;
  const withCsrf = UNSAFE_METHODS.has(request.method) && token && !request.headers.has('X-CSRFToken')
    ? request.clone({ headers: request.headers.set('X-CSRFToken', token) })
    : request;

  const auth = inject(CommunityAuthService, { optional: true });
  return next(withCsrf.clone({ withCredentials: true })).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401 && auth) {
        auth.clearCurrentUser();
      }
      return throwError(() => error);
    }),
  );
};
