import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlSegment, UrlTree } from '@angular/router';
import { API_URL } from '../data/api-url';
import { authGuard, guestGuard } from './auth.guards';
import { authInterceptor } from './auth.interceptor';
import { AUTH_ENABLED, AuthService } from './auth.service';

const API = 'http://api.test';
const user = { id: 1, email: 'ada@example.com', name: 'Ada', role: 'EDITOR' as const };

function setup(enabled: boolean) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(withInterceptors([authInterceptor])),
      provideHttpClientTesting(),
      { provide: API_URL, useValue: API },
      { provide: AUTH_ENABLED, useValue: enabled },
    ],
  });
  const auth = TestBed.inject(AuthService);
  // jsdom cannot navigate; logout's redirect is not under test here.
  const logout = vi.spyOn(auth, 'logout').mockImplementation(() => undefined);
  return {
    auth,
    logout,
    http: TestBed.inject(HttpClient),
    backend: TestBed.inject(HttpTestingController),
  };
}

function signIn({ auth, backend }: ReturnType<typeof setup>) {
  auth.login('ada@example.com', 'secret').subscribe();
  backend
    .expectOne(`${API}/auth/login`)
    .flush({ accessToken: 'tok-123', tokenType: 'Bearer', expiresIn: 3600, user });
}

function runGuard(guard: typeof authGuard, path: string) {
  const segments = path ? path.split('/').map((p) => new UrlSegment(p, {})) : [];
  const snapshot = {} as Parameters<typeof authGuard>[2]; // unused by these guards
  return TestBed.runInInjectionContext(() => guard({}, segments, snapshot));
}

describe('Authentication (frontend)', () => {
  beforeEach(() => localStorage.clear());

  it('signs in, keeps the session across reloads and sends the bearer token', () => {
    const t = setup(true);
    expect(t.auth.isSignedIn()).toBe(false);

    signIn(t);
    expect(t.auth.isSignedIn()).toBe(true);
    expect(t.auth.user()).toEqual(user);
    expect(JSON.parse(localStorage.getItem('crewforge.session.v1')!).token).toBe('tok-123');

    t.http.get(`${API}/skills`).subscribe();
    expect(t.backend.expectOne(`${API}/skills`).request.headers.get('Authorization')).toBe(
      'Bearer tok-123',
    );
  });

  it('never sends the token to other hosts', () => {
    const t = setup(true);
    signIn(t);
    t.http.get('https://elsewhere.test/data').subscribe();
    expect(t.backend.expectOne('https://elsewhere.test/data').request.headers.has('Authorization')).toBe(
      false,
    );
  });

  it('signs out when the API answers 401, but not for a failed sign-in', () => {
    const t = setup(true);
    t.auth.login('ada@example.com', 'wrong').subscribe({ error: () => undefined });
    t.backend.expectOne(`${API}/auth/login`).flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(t.logout).not.toHaveBeenCalled();

    signIn(t);
    t.http.get(`${API}/people`).subscribe({ error: () => undefined });
    t.backend.expectOne(`${API}/people`).flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(t.logout).toHaveBeenCalledWith({ expired: true });
  });

  it('ignores an expired stored session', () => {
    localStorage.setItem(
      'crewforge.session.v1',
      JSON.stringify({ token: 'old', user, expiresAt: Date.now() - 1000 }),
    );
    expect(setup(true).auth.isSignedIn()).toBe(false);
  });

  it('guards send signed-out users to /login with a return URL', () => {
    setup(true);
    const router = TestBed.inject(Router);

    const result = runGuard(authGuard, 'people') as UrlTree;
    expect(router.serializeUrl(result)).toBe('/login?returnUrl=%2Fpeople');
    expect(runGuard(guestGuard, 'login')).toBe(true);
  });

  it('is a no-op when auth is disabled (demo and mock modes)', () => {
    const t = setup(false);
    expect(t.auth.isSignedIn()).toBe(true);
    expect(runGuard(authGuard, 'people')).toBe(true);
    expect(TestBed.inject(Router).serializeUrl(runGuard(guestGuard, 'login') as UrlTree)).toBe('/');

    t.http.get(`${API}/skills`).subscribe();
    expect(t.backend.expectOne(`${API}/skills`).request.headers.has('Authorization')).toBe(false);
  });
});
