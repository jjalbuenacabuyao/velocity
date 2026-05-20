import { Routes } from '@angular/router';
import { authGuardGuard, guestGuardGuard } from './core/guards';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuardGuard],
    loadComponent: () => import('./login/login').then((m) => m.Login),
  },
  {
    path: 'signup',
    canActivate: [guestGuardGuard],
    loadComponent: () => import('./signup/signup').then((m) => m.Signup),
  },
  {
    path: 'home',
    canActivate: [authGuardGuard],
    loadComponent: () => import('./home/home').then((m) => m.Home),
    children: [
      {
        // Temporarily redirect to scrumsheet until a proper dashboard was implemented
        path: '',
        pathMatch: 'full',
        redirectTo: 'scrumsheet',
      },
      {
        path: 'scrumsheet',
        title: 'Scrum Sheet',
        canActivate: [authGuardGuard],
        loadComponent: () => import('./scrumsheet/scrumsheet').then((m) => m.Scrumsheet),
      },
    ],
  },
  {
    path: 'workspaces/:id',
    canActivate: [authGuardGuard],
    loadComponent: () => import('./workspaces/workspaces').then((m) => m.Workspaces),
    children: [
      {
        path: 'members',
        canActivate: [authGuardGuard],
        loadComponent: () =>
          import('./workspace-members/workspace-members').then((m) => m.WorkspaceMembers),
      },
      {
        path: 'scrum',
        canActivate: [authGuardGuard],
        loadComponent: () => import('./scrum/scrum').then((m) => m.Scrum),
      },
      {
        path: 'sprints',
        canActivate: [authGuardGuard],
        loadComponent: () => import('./sprints/sprints').then((m) => m.Sprints),
      },
      {
        path: 'projects/:projectId/issues',
        canActivate: [authGuardGuard],
        loadComponent: () => import('./team-issues/issues').then((m) => m.Issues),
      },
      {
        path: 'teams/:teamId/issues',
        canActivate: [authGuardGuard],
        loadComponent: () => import('./team-issues/issues').then((m) => m.Issues),
      },
      {
        path: 'teams/:teamId/sprints',
        canActivate: [authGuardGuard],
        loadComponent: () => import('./sprints/sprints').then((m) => m.Sprints),
      },
      {
        path: 'settings',
        canActivate: [authGuardGuard],
        loadComponent: () =>
          import('./workspace-settings/workspace-settings').then((m) => m.WorkspaceSettings),
      },
    ],
  },
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'home',
  },
];
