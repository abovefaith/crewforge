import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, InjectionToken, signal } from '@angular/core';
import { map, Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { API_URL } from '../data/api-url';

/** Whether the API requires sign-in. Comes from the environment; override in tests. */
export const AUTH_ENABLED = new InjectionToken<boolean>('AUTH_ENABLED', {
  factory: () => environment.auth,
});

export type UserRole = 'VIEWER' | 'EDITOR' | 'ADMIN';

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: UserRole;
}

interface TokenResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: AuthUser;
}

interface Session {
  token: string;
  user: AuthUser;
  /** Epoch milliseconds. */
  expiresAt: number;
}

const STORAGE_KEY = 'crewforge.session.v1';

/**
 * Signs in against the API's `/auth/login` and holds the bearer token.
 *
 * Disabled (always "signed in") when `environment.auth` is false: the demo build and the
 * json-server mock have no accounts.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(API_URL);

  readonly enabled = inject(AUTH_ENABLED);

  private readonly session = signal<Session | null>(this.enabled ? restore() : null);

  readonly user = computed(() => this.session()?.user ?? null);
  readonly token = computed(() => this.session()?.token ?? null);
  readonly isSignedIn = computed(() => !this.enabled || this.session() !== null);

  login(email: string, password: string): Observable<AuthUser> {
    return this.http.post<TokenResponse>(`${this.apiUrl}/auth/login`, { email, password }).pipe(
      tap((res) => {
        const session: Session = {
          token: res.accessToken,
          user: res.user,
          expiresAt: Date.now() + res.expiresIn * 1000,
        };
        this.session.set(session);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
        } catch {
          // Storage unavailable: the session lasts until the tab closes.
        }
      }),
      map((res) => res.user),
    );
  }

  /**
   * Forgets the token and reloads at the sign-in page. A full reload, rather than a route
   * change, guarantees no data cached by the stores outlives the session.
   */
  logout(options: { expired?: boolean } = {}): void {
    this.session.set(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Nothing stored.
    }
    const url = new URL('login', document.baseURI);
    if (options.expired) url.searchParams.set('expired', '1');
    window.location.assign(url.href);
  }
}

function restore(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as Session;
    return session.expiresAt > Date.now() ? session : null;
  } catch {
    return null;
  }
}
