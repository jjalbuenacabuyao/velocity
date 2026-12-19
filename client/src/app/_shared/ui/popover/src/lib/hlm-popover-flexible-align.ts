import {
  ConnectedPosition,
  FlexibleConnectedPositionStrategy,
  PositionStrategy,
} from '@angular/cdk/overlay';
import { Directive, inject } from '@angular/core';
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

/** The protected `BrnPopover` methods that decide where it opens. */
type Positioning = {
  getAttachPositions(): ConnectedPosition[];
  getPositionStrategy(): PositionStrategy | null | undefined;
};

/**
 * `BrnPopover` gives a centred popover nowhere to go when it overflows the
 * viewport, and never pushes one that fits nowhere back on screen. This tries
 * every alignment, the preferred one first and below the trigger before above,
 * then pushes.
 */
@Directive({
  selector: '[hlmPopoverFlexibleAlign]',
})
export class HlmPopoverFlexibleAlign {
  constructor() {
    const popover = inject(BrnPopover);
    const positioning = popover as unknown as Positioning;
    const strategy = positioning.getPositionStrategy.bind(popover);

    positioning.getAttachPositions = () =>
      sides.flatMap(({ originY, overlayY }) =>
        alignFallbacks[popover.align()].map((x) => ({
          originX: x,
          originY,
          overlayX: x,
          overlayY,
          offsetY:
            originY === 'top' ? -popover.sideOffset() : popover.sideOffset(),
          offsetX: popover.offsetX(),
        })),
      );

    // The margin makes room for the trigger offset, applied after the push.
    positioning.getPositionStrategy = () =>
      (strategy() as FlexibleConnectedPositionStrategy | null | undefined)
        ?.withPush(true)
        .withViewportMargin(popover.sideOffset());
  }
}
