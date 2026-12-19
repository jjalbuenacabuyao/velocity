import { effect, EffectRef } from '@angular/core';
import { pageTitle } from '@signality/core';

/**
 * Keeps the document title at what `title` returns, and leaves it alone while
 * that is `undefined`.
 */
export function injectPageTitle(title: () => string | undefined): EffectRef {
  const documentTitle = pageTitle();

  return effect(() => {
    const value = title();
    if (value !== undefined) documentTitle.set(value);
  });
}
