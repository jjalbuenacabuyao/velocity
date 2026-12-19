import { Directive } from '@angular/core';
import { BrnCombobox } from '@spartan-ng/brain/combobox';
import {
  BrnPopover,
  provideBrnPopoverConfig,
  provideBrnPopoverDefaultOptions,
} from '@spartan-ng/brain/popover';
import { HlmPopoverFlexibleAlign } from '@spartan-ng/helm/popover';
import { classes } from '@spartan-ng/helm/utils';

@Directive({
  selector: '[hlmCombobox],hlm-combobox',
  exportAs: 'hlmCombobox',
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
      directive: BrnCombobox,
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
export class HlmCombobox {
  constructor() {
    classes(() => 'block');
  }
}
