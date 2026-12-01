import {
  HttpErrorResponse,
  HttpEvent,
  HttpInterceptorFn,
  HttpRequest,
  HttpResponse,
} from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { delay, Observable, of, throwError } from 'rxjs';
import { API_URL } from './api-url';
import seed from './seed.json';

type Row = { id: number } & Record<string, unknown>;
type Database = Record<string, Row[]>;

const STORAGE_KEY = 'crewforge.demo-db.v1';
const LATENCY_MS = 150;

/**
 * An in-browser stand-in for json-server, so the deployed demo works without a backend.
 * Implements the same REST surface the app uses and persists to localStorage.
 */
@Injectable({ providedIn: 'root' })
export class DemoDatabase {
  private db: Database = this.load();

  handle(req: HttpRequest<unknown>, baseUrl: string): Observable<HttpEvent<unknown>> {
    const path = req.url
      .slice(baseUrl.length)
      .split('?')[0]
      .replace(/^\/+|\/+$/g, '');
    const [collection, rawId, ...extra] = path.split('/');
    const rows = this.db[collection];
    const id = rawId === undefined ? undefined : Number(rawId);

    if (!rows || extra.length > 0 || (id !== undefined && !Number.isInteger(id))) {
      return fail(req, 404);
    }

    const index = id === undefined ? -1 : rows.findIndex((row) => row.id === id);
    const body = req.body as Record<string, unknown> | null;

    switch (req.method) {
      case 'GET':
        if (id === undefined) return ok(rows);
        return index >= 0 ? ok(rows[index]) : fail(req, 404);

      case 'POST': {
        if (id !== undefined || !body) return fail(req, 400);
        const created: Row = { ...body, id: Math.max(0, ...rows.map((r) => r.id)) + 1 };
        rows.push(created);
        this.save();
        return ok(created, 201);
      }

      case 'PATCH':
      case 'PUT': {
        if (index < 0 || !body) return fail(req, 404);
        const base = req.method === 'PATCH' ? rows[index] : {};
        rows[index] = { ...base, ...body, id: id! };
        this.save();
        return ok(rows[index]);
      }

      case 'DELETE':
        if (index < 0) return fail(req, 404);
        rows.splice(index, 1);
        this.save();
        return ok({});

      default:
        return fail(req, 405);
    }
  }

  /** Restores the original sample data. */
  reset(): void {
    this.db = structuredClone(seed) as unknown as Database;
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Storage unavailable (private mode etc.) — the in-memory reset still applies.
    }
  }

  private load(): Database {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) return JSON.parse(stored) as Database;
    } catch {
      // Fall through to seed data.
    }
    return structuredClone(seed) as unknown as Database;
  }

  private save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.db));
    } catch {
      // Non-fatal: changes stay in memory for this session.
    }
  }
}

/** Routes requests under API_URL to the DemoDatabase. Registered only in demo builds. */
export const demoBackendInterceptor: HttpInterceptorFn = (req, next) => {
  const baseUrl = inject(API_URL);
  if (!req.url.startsWith(baseUrl)) return next(req);
  return inject(DemoDatabase).handle(req, baseUrl);
};

function ok(body: unknown, status = 200): Observable<HttpEvent<unknown>> {
  return of(new HttpResponse({ status, body: structuredClone(body) })).pipe(delay(LATENCY_MS));
}

function fail(req: HttpRequest<unknown>, status: number): Observable<never> {
  return throwError(() => new HttpErrorResponse({ status, url: req.url })).pipe(delay(LATENCY_MS));
}
