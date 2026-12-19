import { effect } from '@angular/core';

/**
 * Saves the active view whenever its filters or settings change, so there is no
 * explicit "Update view" step. Debounced to coalesce rapid changes (e.g. column
 * reorders). Terminates cleanly: the mutation optimistically rewrites the cached
 * payload, which makes `needsSave` false again.
 */
export function injectViewAutoSave(
  needsSave: () => boolean,
  save: () => void,
): void {
  let timer: ReturnType<typeof setTimeout> | undefined;

  effect(
    () => {
      if (!needsSave()) return;

      clearTimeout(timer);
      timer = setTimeout(save, 400);
    },
    { debugName: 'autoSaveActiveView' },
  );
}
