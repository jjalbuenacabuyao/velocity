import { ListRange } from '@angular/cdk/collections';
import { CdkVirtualScrollViewport } from '@angular/cdk/scrolling';
import { afterRenderEffect } from '@angular/core';
import { Subscription } from 'rxjs';

/** Calls `onRange` with what the viewport renders, now and as that changes. */
export function followRenderedRange(
  viewport: CdkVirtualScrollViewport,
  onRange: (range: ListRange) => void,
): Subscription {
  onRange(viewport.getRenderedRange());

  return viewport.renderedRangeStream.subscribe(onRange);
}

/**
 * The same for a queried viewport, for as long as the component lives. Signals
 * `onRange` reads for the first range call it again when they change, so a list
 * still near its end after a page arrives asks for the next one.
 */
export function injectRenderedRange(
  viewport: () => CdkVirtualScrollViewport | undefined,
  onRange: (range: ListRange) => void,
): void {
  afterRenderEffect((onCleanup) => {
    const current = viewport();
    if (!current) return;

    const subscription = followRenderedRange(current, onRange);
    onCleanup(() => subscription.unsubscribe());
  });
}
