import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { API_URL } from '../data/api-url';
import { AuthService } from './auth.service';

/**
 * Adds `Authorization: Bearer <token>` to API requests. A 401 from the API means the session
 * is gone (expired, revoked or the user was deleted), so it signs the user out.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const apiUrl = inject(API_URL);
  if (!auth.enabled || !req.url.startsWith(apiUrl)) return next(req);

  const isLogin = req.url === `${apiUrl}/auth/login`;
  const token = auth.token();
  const request =
    token && !isLogin ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(request).pipe(
    catchError((error: unknown) => {
      if (!isLogin && error instanceof HttpErrorResponse && error.status === 401) {
        auth.logout({ expired: true });
      }
      return throwError(() => error);
    }),
  );
};
