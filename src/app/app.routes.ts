import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guards';

// Each feature is lazy-loaded so the initial bundle only contains the shell.
export const routes: Routes = [
  {
    path: 'login',
    title: 'Sign in · Crewforge',
    canMatch: [guestGuard],
    loadComponent: () => import('./features/login/login-page').then((m) => m.LoginPage),
  },
  {
    // Everything else needs a signed-in user when the API has auth enabled.
    path: '',
    canMatch: [authGuard],
    children: [
      {
        path: '',
        title: 'Overview · Crewforge',
        loadComponent: () =>
          import('./features/overview/overview-page').then((m) => m.OverviewPage),
      },
      {
        path: 'people',
        title: 'People · Crewforge',
        loadComponent: () => import('./features/people/people-page').then((m) => m.PeoplePage),
      },
      {
        path: 'skills',
        title: 'Skills matrix · Crewforge',
        loadComponent: () => import('./features/skills/skills-page').then((m) => m.SkillsPage),
      },
      {
        path: 'projects',
        title: 'Projects · Crewforge',
        loadComponent: () =>
          import('./features/projects/projects-page').then((m) => m.ProjectsPage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
