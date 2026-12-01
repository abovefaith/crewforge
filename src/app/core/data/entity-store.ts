import { HttpClient, httpResource, HttpResourceRef } from '@angular/common/http';
import { computed, inject, Signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { Draft } from '../models';
import { API_URL } from './api-url';

/**
 * Signal-based store for one REST collection (`GET/POST /things`, `PATCH/DELETE /things/:id`).
 *
 * Reads are declarative via `httpResource`; writes go through HttpClient and then
 * update the cached list in place, so the UI reflects changes without a refetch.
 */
export abstract class EntityStore<T extends { id: number }> {
  private readonly http = inject(HttpClient);
  private readonly url: string;

  private readonly resource: HttpResourceRef<T[]>;

  /** All entities. Empty while loading for the first time or after an error. */
  readonly all: Signal<T[]>;
  readonly byId: Signal<ReadonlyMap<number, T>>;
  readonly isLoading: Signal<boolean>;
  readonly error: Signal<unknown>;

  protected constructor(collection: string) {
    this.url = `${inject(API_URL)}/${collection}`;
    this.resource = httpResource<T[]>(() => this.url, { defaultValue: [] });

    this.all = computed(() => (this.resource.hasValue() ? this.resource.value() : []));
    this.byId = computed(() => new Map(this.all().map((entity) => [entity.id, entity])));
    this.isLoading = this.resource.isLoading;
    this.error = this.resource.error;
  }

  reload(): void {
    this.resource.reload();
  }

  create(draft: Draft<T>): Observable<T> {
    return this.http
      .post<T>(this.url, draft)
      .pipe(tap((created) => this.resource.update((list) => [...list, created])));
  }

  update(id: number, changes: Partial<Draft<T>>): Observable<T> {
    return this.http
      .patch<T>(`${this.url}/${id}`, changes)
      .pipe(
        tap((updated) =>
          this.resource.update((list) =>
            list.map((entity) => (entity.id === id ? updated : entity)),
          ),
        ),
      );
  }

  remove(id: number): Observable<void> {
    return this.http
      .delete<void>(`${this.url}/${id}`)
      .pipe(tap(() => this.resource.update((list) => list.filter((entity) => entity.id !== id))));
  }
}
