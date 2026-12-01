import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { AUTH_ENABLED } from './core/auth/auth.service';

async function render(authEnabled: boolean) {
  localStorage.clear();
  await TestBed.configureTestingModule({
    imports: [App],
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: AUTH_ENABLED, useValue: authEnabled },
    ],
  }).compileComponents();

  const fixture = TestBed.createComponent(App);
  TestBed.tick();
  // Answer any initial data requests so the app can settle.
  TestBed.inject(HttpTestingController)
    .match(() => true)
    .forEach((req) => req.flush([]));
  await fixture.whenStable();

  const el = fixture.nativeElement as HTMLElement;
  return {
    brand: el.querySelector('header a')?.textContent,
    links: [...el.querySelectorAll('nav[aria-label="Main"] a')].map((a) => a.textContent?.trim()),
  };
}

describe('App shell', () => {
  it('renders the brand and main navigation', async () => {
    const { brand, links } = await render(false);
    expect(brand).toContain('Crewforge');
    expect(links).toEqual(['Overview', 'People', 'Skills', 'Projects']);
  });

  it('hides the navigation until the user signs in when the API requires auth', async () => {
    const { brand, links } = await render(true);
    expect(brand).toContain('Crewforge');
    expect(links).toEqual([]);
  });
});
