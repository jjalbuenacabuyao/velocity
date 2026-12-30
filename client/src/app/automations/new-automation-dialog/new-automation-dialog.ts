import { Component, output, viewChild } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { AutomationTemplates } from '../automation-templates/automation-templates';

@Component({
  selector: 'vel-new-automation-dialog',
  imports: [NgIcon, HlmButtonImports, HlmDialogImports, AutomationTemplates],
  providers: [provideIcons({ lucidePlus })],
  templateUrl: './new-automation-dialog.html',
})
export class NewAutomationDialog {
  /** A template's id, or undefined to start from scratch. */
  readonly picked = output<string | undefined>();

  private readonly dialog = viewChild.required(HlmDialog);

  open() {
    this.dialog().open();
  }

  protected pick(template: string | undefined, dialog: { close: () => void }) {
    dialog.close();
    this.picked.emit(template);
  }
}
