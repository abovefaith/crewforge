import { HttpEvent, HttpRequest, HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { filter, firstValueFrom, Observable } from 'rxjs';
import { DemoDatabase } from './demo-backend';

const BASE = '/api';

function send(db: DemoDatabase, method: string, url: string, body: unknown = null) {
  const req = new HttpRequest(method, `${BASE}${url}`, body);
  return firstValueFrom(
    (db.handle(req, BASE) as Observable<HttpEvent<unknown>>).pipe(
      filter((e): e is HttpResponse<unknown> => e instanceof HttpResponse),
    ),
  );
}

describe('DemoDatabase', () => {
  let db: DemoDatabase;

  beforeEach(() => {
    localStorage.clear();
    db = TestBed.inject(DemoDatabase);
    db.reset();
  });

  it('lists a seeded collection', async () => {
    const res = await send(db, 'GET', '/skills');
    expect(Array.isArray(res.body)).toBe(true);
    expect((res.body as unknown[]).length).toBeGreaterThan(0);
  });

  it('creates with the next id, then reads, patches and deletes', async () => {
    const created = (await send(db, 'POST', '/skills', { name: 'Rust', category: 'Backend' }))
      .body as { id: number; name: string };
    expect(created.id).toBeGreaterThan(0);

    const patched = (await send(db, 'PATCH', `/skills/${created.id}`, { name: 'Rust 2024' }))
      .body as { name: string; category: string };
    expect(patched).toMatchObject({ name: 'Rust 2024', category: 'Backend' });

    await send(db, 'DELETE', `/skills/${created.id}`);
    await expect(send(db, 'GET', `/skills/${created.id}`)).rejects.toMatchObject({ status: 404 });
  });

  it('persists changes to localStorage across instances', async () => {
    await send(db, 'POST', '/skills', { name: 'Elixir', category: 'Backend' });
    const fresh = new DemoDatabase();
    const skills = (await send(fresh, 'GET', '/skills')).body as { name: string }[];
    expect(skills.some((s) => s.name === 'Elixir')).toBe(true);
  });

  it('returns 404 for unknown collections', async () => {
    await expect(send(db, 'GET', '/unknown')).rejects.toMatchObject({ status: 404 });
  });
});
