import { Routes } from '@angular/router';
import { authGuardGuard } from './core/guards/auth-guard-guard';
import { guestGuardGuard } from './core/guards/guest-guard-guard';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuardGuard],
    loadComponent: () => import('./pages/login/login').then((m) => m.Login),
  },
  {
    path: 'signup',
    canActivate: [guestGuardGuard],
    loadComponent: () => import('./pages/signup/signup').then((m) => m.Signup),
  },
  {
    path: 'scrumsheet',
    canActivate: [authGuardGuard],
    loadComponent: () => import('./pages/scrumsheet/scrumsheet').then((m) => m.Scrumsheet),
  },
  {
    path: 'workspace/:id',
    canActivate: [authGuardGuard],
    loadComponent: () => import('./layout/workspace-layout/workspace-layout').then(m => m.WorkspaceLayout),
  },
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'scrumsheet',
  }
];
