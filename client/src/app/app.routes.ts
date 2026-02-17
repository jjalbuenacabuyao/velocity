import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'scrumsheet',
    loadComponent: () => import('./pages/scrumsheet/scrumsheet').then(m => m.Scrumsheet)
  }
];
