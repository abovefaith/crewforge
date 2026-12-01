import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'cf-login-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  template: `
    <div class="mx-auto mt-8 max-w-sm">
      <h1 class="text-2xl font-bold tracking-tight text-slate-900">Sign in</h1>
      <p class="mt-1 text-sm text-slate-500">Use the account your Crewforge admin created for you.</p>

      @if (expired() && !error()) {
        <p
          role="status"
          class="mt-6 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800"
        >
          Your session has ended. Please sign in again.
        </p>
      }
      @if (error(); as message) {
        <p
          role="alert"
          class="mt-6 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          {{ message }}
        </p>
      }

      <form [formGroup]="form" (ngSubmit)="submit()" novalidate class="mt-6 space-y-4">
        <div>
          <label for="login-email" class="field-label">Email</label>
          <input
            id="login-email"
            type="email"
            formControlName="email"
            autocomplete="username"
            class="field-input"
            [attr.aria-invalid]="invalid('email')"
            aria-describedby="login-email-err"
          />
          @if (invalid('email')) {
            <p id="login-email-err" class="field-error">Enter a valid email address.</p>
          }
        </div>
        <div>
          <label for="login-password" class="field-label">Password</label>
          <input
            id="login-password"
            type="password"
            formControlName="password"
            autocomplete="current-password"
            class="field-input"
            [attr.aria-invalid]="invalid('password')"
            aria-describedby="login-password-err"
          />
          @if (invalid('password')) {
            <p id="login-password-err" class="field-error">Enter your password.</p>
          }
        </div>
        <button type="submit" [disabled]="busy()" class="btn-primary w-full justify-center">
          {{ busy() ? 'Signing in…' : 'Sign in' }}
        </button>
      </form>
    </div>
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Query params, bound by the router (withComponentInputBinding). */
  readonly returnUrl = input<string>();
  readonly expired = input<string>();

  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  private readonly submitted = signal(false);

  protected readonly form = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  protected invalid(name: 'email' | 'password'): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || this.submitted());
  }

  protected submit(): void {
    this.submitted.set(true);
    if (this.form.invalid || this.busy()) return;

    this.busy.set(true);
    this.error.set(null);
    const { email, password } = this.form.getRawValue();
    this.auth.login(email, password).subscribe({
      next: () => void this.router.navigateByUrl(safeReturnUrl(this.returnUrl())),
      error: (err: unknown) => {
        this.busy.set(false);
        this.error.set(describeError(err));
      },
    });
  }
}

/** Only same-app paths, so a crafted link cannot redirect elsewhere after sign-in. */
function safeReturnUrl(url: string | undefined): string {
  return url && url.startsWith('/') && !url.startsWith('//') && url !== '/login' ? url : '/';
}

function describeError(err: unknown): string {
  const status = err instanceof HttpErrorResponse ? err.status : -1;
  switch (status) {
    case 401:
      return 'Invalid email or password.';
    case 429:
      return 'Too many sign-in attempts. Wait a minute and try again.';
    case 0:
      return "Couldn't reach the API. Is it running? Start it with npm run api.";
    default:
      return 'Sign-in failed. Please try again.';
  }
}
