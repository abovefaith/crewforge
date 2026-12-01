import { inject } from '@angular/core';
import { CanMatchFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Lets signed-in users through; sends everyone else to /login, remembering where they were going. */
export const authGuard: CanMatchFn = (_route, segments) => {
  if (inject(AuthService).isSignedIn()) return true;
  const returnUrl = '/' + segments.map((s) => s.path).join('/');
  return inject(Router).createUrlTree(['/login'], {
    queryParams: returnUrl === '/' ? {} : { returnUrl },
  });
};

/** The sign-in page is only for signed-out users of an API that has auth. */
export const guestGuard: CanMatchFn = () => {
  const auth = inject(AuthService);
  return auth.enabled && !auth.isSignedIn() ? true : inject(Router).createUrlTree(['/']);
};
