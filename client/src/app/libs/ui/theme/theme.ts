import { Service } from '@angular/core';
import { storage } from '@signality/core/browser/storage';

export type Theme = 'light' | 'dark';

@Service()
export class ThemeStore {
  readonly theme = storage<Theme>('velocity:theme', 'light');
}
