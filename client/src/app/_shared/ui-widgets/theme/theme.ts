import { computed, Service } from '@angular/core';
import { mediaQuery } from '@signality/core/browser/media-query';
import { storage } from '@signality/core/browser/storage';

export type Theme = 'light' | 'dark';

const DARK_QUERY = '(prefers-color-scheme: dark)';

@Service()
export class ThemeStore {
  private readonly prefersDark = mediaQuery(DARK_QUERY, {
    initialValue: window.matchMedia(DARK_QUERY).matches,
  });
  private readonly system = computed<Theme>(() =>
    this.prefersDark() ? 'dark' : 'light',
  );

  // Only a theme that differs from the system's is pinned: toggling back to
  // the system's clears it, so later changes to the system still apply.
  readonly override = storage<Theme | null>('velocity:theme', null, {
    serializer: {
      read: (raw) => (raw === 'light' || raw === 'dark' ? raw : null),
      write: (theme) => String(theme),
    },
  });

  readonly theme = computed(() => this.override() ?? this.system());

  toggle() {
    const next: Theme = this.theme() === 'dark' ? 'light' : 'dark';
    this.override.set(next === this.system() ? null : next);
  }
}
