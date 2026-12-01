import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Workspace } from '../core/data/workspace';
import { environment } from '../../environments/environment';

/** Shows loading and error states for the workspace data, with a retry action. */
@Component({
  selector: 'cf-load-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (workspace.hasError()) {
      <div
        role="alert"
        class="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
      >
        <span>
          Couldn't reach the API.
          @if (!demo) {
            Is json-server running? Start it with
            <code class="rounded bg-red-100 px-1">npm run api</code>.
          }
        </span>
        <button
          type="button"
          (click)="workspace.reload()"
          class="rounded-lg border border-red-300 bg-white px-3 py-1.5 font-medium hover:bg-red-100"
        >
          Retry
        </button>
      </div>
    } @else if (workspace.isLoading()) {
      <p role="status" class="mb-6 animate-pulse text-sm text-slate-500">Loading workspace…</p>
    }
  `,
})
export class LoadState {
  protected readonly workspace = inject(Workspace);
  protected readonly demo = environment.useDemoBackend;
}
