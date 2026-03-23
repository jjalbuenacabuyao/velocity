import { Injectable, signal } from '@angular/core';

export type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'velocity-theme';

@Injectable({
  providedIn: 'root',
})
export class Theme {
  readonly themeMode = signal<ThemeMode>(this.getStoredTheme());

  toggleTheme() {
    const nextTheme = this.themeMode() === 'dark' ? 'light' : 'dark';
    this.themeMode.set(nextTheme);
    localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
  }

  private getStoredTheme(): ThemeMode {
    const storedTheme = localStorage.getItem(THEME_STORAGE_KEY);
    return storedTheme === 'dark' ? 'dark' : 'light';
  }
}
