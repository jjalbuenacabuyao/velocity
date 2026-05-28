import { ChangeDetectionStrategy, Component, signal, viewChild } from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { form, FormField, minLength, required } from '@angular/forms/signals';
import { whitespace } from '../../libs/validators';

@Component({
  selector: 'vel-new-workspace-dialog',
  imports: [
    HlmButtonImports,
    HlmDialogImports,
    HlmInputImports,
    HlmLabelImports,
    HlmFieldImports,
    FormField,
  ],
  templateUrl: './new-workspace-dialog.html',
  styleUrl: './new-workspace-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewWorkspaceDialog {
  private readonly dialog = viewChild.required(HlmDialog);

  readonly workspaceModel = signal({
    workspaceName: '',
  });

  readonly workspaceForm = form(this.workspaceModel, (schemaPath) => {
    required(schemaPath.workspaceName, {
      message: 'Workspace name is required',
    });
    minLength(schemaPath.workspaceName, 3, {
      message: 'Name must be at least 3 characters',
    });
    whitespace(schemaPath.workspaceName, {
      message: 'Workspace name cannot be an empty space',
    });
  });

  open() {
    this.dialog().open();
  }
}
