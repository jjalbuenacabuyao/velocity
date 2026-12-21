import { effect } from '@angular/core';

/**
 * Saves the active view whenever its filters or settings change, so there is no
 * explicit "Update view" step. Debounced to coalesce rapid changes (e.g. column
 * reorders).
 *
 * Each `state` is saved once: a refused save is rolled back, which makes
 * `needsSave` true again, and it must not be sent until something changes.
 */
export function injectViewAutoSave(
  state: () => string,
  needsSave: () => boolean,
  save: () => void,
): void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let seen: string | undefined;
  let tried = false;

  effect(
    () => {
      const current = state();
      if (current !== seen) {
        seen = current;
        tried = false;
      }
      if (!needsSave() || tried) return;

      clearTimeout(timer);
      timer = setTimeout(() => {
        tried = true;
        save();
      }, 400);
    },
    { debugName: 'autoSaveActiveView' },
  );
}
