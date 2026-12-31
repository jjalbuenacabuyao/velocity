import { Component, signal, viewChild } from '@angular/core';
import {
  HlmAlertDialog,
  HlmAlertDialogImports,
} from '@spartan-ng/helm/alert-dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { ChangeScope, ScrumRepeat } from '@_shared/types';
import { describeRepeat } from '../task-repeat';

/** Asks which days of a repeating task a change is for. */
@Component({
  selector: 'vel-change-scope-dialog',
  imports: [HlmAlertDialogImports, HlmButtonImports],
  templateUrl: './change-scope-dialog.html',
})
export class ChangeScopeDialog {
  private readonly dialog = viewChild.required(HlmAlertDialog);

  protected readonly repeats = signal('');
  private answer: ((scope: ChangeScope | null) => void) | null = null;

  /** Null if the change is called off. */
  ask(repeat: ScrumRepeat): Promise<ChangeScope | null> {
    this.repeats.set(describeRepeat(repeat));
    this.dialog().open();

    return new Promise((resolve) => (this.answer = resolve));
  }

  protected settle(scope: ChangeScope | null) {
    this.answer?.(scope);
    this.answer = null;
  }
}
