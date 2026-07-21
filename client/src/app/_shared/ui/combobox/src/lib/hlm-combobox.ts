import { Directive } from '@angular/core';
import { BrnCombobox } from '@spartan-ng/brain/combobox';
import { provideBrnDialogDefaultOptions } from '@spartan-ng/brain/dialog';
import { BrnPopover, provideBrnPopoverConfig } from '@spartan-ng/brain/popover';
import { HlmPopoverFlexibleAlign } from '@spartan-ng/helm/popover';
import { classes } from '@spartan-ng/helm/utils';

@Directive({
  selector: '[hlmCombobox],hlm-combobox',
  providers: [
    provideBrnPopoverConfig({
      align: 'start',
      sideOffset: 6,
    }),
    provideBrnDialogDefaultOptions({
      autoFocus: 'first-heading',
    }),
  ],
  hostDirectives: [
    {
      directive: BrnCombobox,
      inputs: [
        'autoHighlight',
        'disabled',
        'filter',
        'search',
        'value',
        'itemToString',
        'filterOptions',
        'isItemEqualToValue',
      ],
      outputs: ['searchChange', 'valueChange'],
    },
    {
      directive: BrnPopover,
      inputs: [
        'align',
        'autoFocus',
        'closeDelay',
        'closeOnOutsidePointerEvents',
        'sideOffset',
        'state',
        'offsetX',
        'restoreFocus',
      ],
      outputs: ['stateChanged', 'closed'],
    },
    // Must stay after BrnPopover — see HlmPopoverFlexibleAlign.
    HlmPopoverFlexibleAlign,
  ],
  host: {
    'data-slot': 'combobox',
  },
})
export class HlmCombobox {
  constructor() {
    classes(() => 'block');
  }
}
