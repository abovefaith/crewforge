import { TitleCasePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { environment } from '../environments/environment';
import { AuthService } from './core/auth/auth.service';
import { DemoDatabase } from './core/data/demo-backend';
import { Workspace } from './core/data/workspace';

@Component({
  selector: 'cf-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TitleCasePipe],
  templateUrl: './app.html',
})
export class App {
  // Only the demo needs the workspace here. Injecting it otherwise would start loading data
  // before the user has signed in.
  private readonly workspace = environment.useDemoBackend ? inject(Workspace) : null;
  private readonly demoDb = environment.useDemoBackend ? inject(DemoDatabase) : null;

  protected readonly auth = inject(AuthService);
  protected readonly isDemo = environment.useDemoBackend;
  protected readonly year = new Date().getFullYear();
  protected readonly links = [
    { path: '/', label: 'Overview', exact: true },
    { path: '/people', label: 'People', exact: false },
    { path: '/skills', label: 'Skills', exact: false },
    { path: '/projects', label: 'Projects', exact: false },
  ];

  protected resetDemo(): void {
    if (!this.demoDb || !confirm('Reset all demo data to the original sample?')) return;
    this.demoDb.reset();
    this.workspace?.reload();
  }
}
