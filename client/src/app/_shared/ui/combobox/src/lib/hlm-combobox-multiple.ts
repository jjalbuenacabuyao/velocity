import { Directive } from '@angular/core';
import { BrnComboboxMultiple } from '@spartan-ng/brain/combobox';
import {
  BrnPopover,
  provideBrnPopoverConfig,
  provideBrnPopoverDefaultOptions,
} from '@spartan-ng/brain/popover';
import { HlmPopoverFlexibleAlign } from '@spartan-ng/helm/popover';
import { classes } from '@spartan-ng/helm/utils';

@Directive({
  selector: '[hlmComboboxMultiple],hlm-combobox-multiple',
  exportAs: 'hlmComboboxMultiple',
  providers: [
    provideBrnPopoverConfig({
      align: 'start',
      sideOffset: 6,
    }),
    // The backdrop takes the outside click, so it closes only this panel and
    // not a dialog underneath.
    provideBrnPopoverDefaultOptions({ role: null, hasBackdrop: true }),
  ],
  hostDirectives: [
    {
      directive: BrnComboboxMultiple,
      inputs: [
        'autoHighlight',
        'closeOnSelect',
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
        'closeOnOutsidePointerEvents',
        'sideOffset',
        'state',
        'offsetX',
        'scrollStrategy',
      ],
      outputs: ['stateChanged', 'closed'],
    },
    HlmPopoverFlexibleAlign,
  ],
  host: { 'data-slot': 'combobox' },
})
export class HlmComboboxMultiple {
  constructor() {
    classes(() => 'block');
  }
}
