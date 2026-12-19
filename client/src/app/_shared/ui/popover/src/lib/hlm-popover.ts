import { Directive } from '@angular/core';
import { BrnPopover } from '@spartan-ng/brain/popover';
import { HlmPopoverFlexibleAlign } from './hlm-popover-flexible-align';

@Directive({
  selector: '[hlmPopover],hlm-popover',
  hostDirectives: [
    {
      directive: BrnPopover,
      inputs: [
        'align',
        'aria-label',
        'autoFocus',
        'attachTo',
        'closeDelay',
        'closeOnOutsidePointerEvents',
        'offsetX',
        'restoreFocus',
        'sideOffset',
        'state',
      ],
      outputs: ['stateChanged', 'closed'],
    },
    // Must stay after BrnPopover — see HlmPopoverFlexibleAlign.
    HlmPopoverFlexibleAlign,
  ],
})
export class HlmPopover {}
