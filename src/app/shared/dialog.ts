import {
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';

/**
 * Thin wrapper around the native <dialog> element: focus trapping, Escape-to-close
 * and the inert backdrop are handled by the browser.
 */
@Component({
  selector: 'cf-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialog
      [attr.aria-labelledby]="headingId"
      (close)="closed.emit()"
      (click)="closeOnBackdrop($event)"
      class="m-auto w-[calc(100%-2rem)] max-w-xl rounded-2xl bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-900/50 backdrop:backdrop-blur-sm"
    >
      <div class="max-h-[85vh] overflow-y-auto p-6">
        <header class="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 [id]="headingId" class="text-lg font-semibold">{{ heading() }}</h2>
            @if (subheading()) {
              <p class="mt-1 text-sm text-slate-500">{{ subheading() }}</p>
            }
          </div>
          <button
            type="button"
            (click)="dialog.close()"
            class="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close dialog"
          >
            <svg viewBox="0 0 20 20" fill="currentColor" class="size-5" aria-hidden="true">
              <path
                d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z"
              />
            </svg>
          </button>
        </header>
        <ng-content />
      </div>
    </dialog>
  `,
})
export class Dialog {
  private static nextId = 0;

  readonly heading = input.required<string>();
  readonly subheading = input('');
  readonly open = input(false);
  readonly closed = output<void>();

  protected readonly headingId = `cf-dialog-${Dialog.nextId++}`;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    effect(() => {
      const el = this.dialog().nativeElement;
      if (this.open() && !el.open) el.showModal();
      if (!this.open() && el.open) el.close();
    });
  }

  protected closeOnBackdrop(event: MouseEvent): void {
    // Clicks on the backdrop target the <dialog> itself; clicks on content target its children.
    if (event.target === this.dialog().nativeElement) this.dialog().nativeElement.close();
  }
}
