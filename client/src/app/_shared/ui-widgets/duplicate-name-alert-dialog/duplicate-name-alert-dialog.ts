import { Component, input, output, viewChild } from '@angular/core';
import {
  HlmAlertDialog,
  HlmAlertDialogImports,
} from '@spartan-ng/helm/alert-dialog';

@Component({
  selector: 'vel-duplicate-name-alert-dialog',
  imports: [HlmAlertDialogImports],
  templateUrl: './duplicate-name-alert-dialog.html',
})
export class DuplicateNameAlertDialog {
  private readonly dialog = viewChild.required(HlmAlertDialog);

  readonly kind = input.required<string>();
  readonly name = input.required<string>();
  readonly confirmed = output<void>();

  open() {
    this.dialog().open();
  }
}
