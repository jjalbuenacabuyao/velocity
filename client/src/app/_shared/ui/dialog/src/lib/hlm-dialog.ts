import { ChangeDetectionStrategy, Component, forwardRef } from '@angular/core';
import {
  BrnDialog,
  BrnDialogState,
  provideBrnDialogDefaultOptions,
} from '@spartan-ng/brain/dialog';
import { HlmDialogOverlay } from './hlm-dialog-overlay';

@Component({
  selector: 'hlm-dialog',
  exportAs: 'hlmDialog',
  imports: [HlmDialogOverlay],
  providers: [
    {
      provide: BrnDialog,
      useExisting: forwardRef(() => HlmDialog),
    },
    provideBrnDialogDefaultOptions({
      // add custom options here
    }),
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <hlm-dialog-overlay />
    <ng-content />
  `,
})
export class HlmDialog extends BrnDialog {
  constructor() {
    super();

    // The browser's back button closes every dialog, which Brain only reports
    // as closed. Whoever follows the state would take it to be open still.
    let state: BrnDialogState = 'closed';
    this.stateChanged.subscribe((changed) => (state = changed));
    this.closed.subscribe(() => {
      if (state === 'open') this.stateChanged.emit('closed');
    });
  }
}
