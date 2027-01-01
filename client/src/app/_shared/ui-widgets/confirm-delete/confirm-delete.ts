import { booleanAttribute, Component, input, output } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideTrash } from '@ng-icons/lucide';
import { HlmAlertDialogImports } from '@spartan-ng/helm/alert-dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';

/** A button that deletes something once that has been confirmed. */
@Component({
  selector: 'vel-confirm-delete',
  imports: [HlmAlertDialogImports, HlmButtonImports, NgIcon],
  templateUrl: './confirm-delete.html',
})
export class ConfirmDelete {
  /** What the button does, such as "Delete Beta". */
  readonly label = input.required<string>();
  readonly heading = input.required<string>();
  readonly description = input.required<string>();
  readonly disabled = input(false, { transform: booleanAttribute });

  readonly confirmed = output();

  protected readonly icon = lucideTrash;
}
