import { Directive, input } from '@angular/core';
import { BrnPopover } from '@spartan-ng/brain/popover';
import { HlmPopoverFlexibleAlign } from './hlm-popover-flexible-align';

@Directive({
  selector: '[hlmPopover],hlm-popover',
  exportAs: 'hlmPopover',
  hostDirectives: [
    {
      directive: BrnPopover,
      inputs: [
        'align',
        'aria-modal',
        'attachTo',
        'autoFocus',
        'closeOnOutsidePointerEvents',
        'offsetX',
        'restoreFocus',
        'scrollStrategy',
        'sideOffset',
        'state',
      ],
      outputs: ['stateChanged', 'closed'],
    },
    HlmPopoverFlexibleAlign,
  ],
  host: { 'data-slot': 'popover' },
})
export class HlmPopover {
  /** Names the panel, which is a dialog. `BrnPopover` has no way to. */
  public readonly ariaLabel = input<string | undefined>(undefined, {
    alias: 'aria-label',
  });
}
