import {
  ConnectedPosition,
  FlexibleConnectedPositionStrategy,
} from '@angular/cdk/overlay';
import { Directive, effect, inject, untracked } from '@angular/core';
import { BrnPopover, BrnPopoverAlign } from '@spartan-ng/brain/popover';

/** Alignments to try, in order, for a given preferred alignment. */
const alignFallbacks: Record<BrnPopoverAlign, BrnPopoverAlign[]> = {
  end: ['end', 'center', 'start'],
  start: ['start', 'center', 'end'],
  center: ['center', 'start', 'end'],
};

/** Sides to try, in order: below the trigger first, then above. */
const sides = [
  { originY: 'bottom', overlayY: 'top' },
  { originY: 'top', overlayY: 'bottom' },
] as const;

/**
 * `BrnPopover` emits only two positions — below and above the trigger — both
 * locked to the same horizontal `align`, with `withPush(false)`. A popover
 * whose preferred alignment overflows the viewport therefore has nowhere to go.
 *
 * This widens that list so the preferred alignment is merely first, not the
 * only option: the overlay stays below the trigger where it can, and within
 * each side falls back through the alignment chain above. CDK takes the first
 * entry that fully fits.
 *
 * Must be listed AFTER `BrnPopover` in a `hostDirectives` array. `BrnPopover`
 * rebuilds its two-position list in an effect keyed on `align`; effects run in
 * creation order and host directives are constructed in array order, so only a
 * later-constructed directive wins. Its `sideOffset`/`offsetX` effects are safe
 * to run on either side of this one — they map over whatever positions are
 * present rather than replacing them.
 */
@Directive({
  selector: '[hlmPopoverFlexibleAlign]',
})
export class HlmPopoverFlexibleAlign {
  private readonly _popover = inject(BrnPopover);

  private readonly syncFlexiblePositions = effect(() => {
    const align = this._popover.align();
    const sideOffset = this._popover.sideOffset();
    const offsetX = this._popover.offsetX();

    const positions: ConnectedPosition[] = sides.flatMap(
      ({ originY, overlayY }) =>
        alignFallbacks[align].map((x) => ({
          originX: x,
          originY,
          overlayX: x,
          overlayY,
          offsetY: originY === 'top' ? -sideOffset : sideOffset,
          offsetX,
        })),
    );

    untracked(() => this._popover.mutableAttachPositions.set(positions));
  });

  // Content that fits nowhere is pushed on screen. The margin makes room for
  // the trigger offset, which is applied after the push.
  private readonly enablePush = effect(() => {
    const strategy = this._popover.mutablePositionStrategy() as
      | FlexibleConnectedPositionStrategy
      | null
      | undefined;

    strategy?.withPush(true).withViewportMargin(this._popover.sideOffset());
  });
}
