import { afterNextRender, Directive, ElementRef, inject } from '@angular/core';
import { BrnOverlayRef } from '@spartan-ng/brain/overlay';
import { classes } from '@spartan-ng/helm/utils';
import { HlmPopover } from './hlm-popover';

@Directive({
  selector: '[hlmPopoverContent],hlm-popover-content',
  exportAs: 'hlmPopoverContent',
  host: {
    'data-slot': 'popover-content',
    '[attr.data-state]': 'state()',
  },
})
export class HlmPopoverContent {
  private readonly _overlayRef = inject(BrnOverlayRef);
  public state = this._overlayRef.state;

  constructor() {
    const popover = inject(HlmPopover, { optional: true });
    const element = inject<ElementRef<HTMLElement>>(ElementRef);

    // The dialog role is on the overlay pane around this element.
    afterNextRender(() => {
      const label = popover?.ariaLabel();

      if (label) {
        element.nativeElement.parentElement?.setAttribute('aria-label', label);
      }
    });

    classes(
      () =>
        'border-border bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 relative flex w-72 flex-col rounded-md border p-4 shadow-md outline-none',
    );
  }
}
