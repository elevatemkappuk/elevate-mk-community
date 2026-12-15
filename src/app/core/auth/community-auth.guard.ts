import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';

import { CommunityAuthService } from '../../api/community-auth.service';

export const communityAuthGuard: CanActivateFn = (_route, state) => {
  const auth = inject(CommunityAuthService);
  const router = inject(Router);
  const returnUrl = safeCommunityReturnUrl(state.url);
  return auth.loadCurrentUser().pipe(map((user) => user ? true : router.createUrlTree(['/sign-in'], { queryParams: { returnUrl } })), catchError(() => of(router.createUrlTree(['/sign-in'], { queryParams: { returnUrl } }))));
};

export function safeCommunityReturnUrl(value: string | null | undefined): string {
  if (!value || !value.startsWith('/community/') || value.startsWith('//') || value.includes('://')) return '/community';
  return value;
}
