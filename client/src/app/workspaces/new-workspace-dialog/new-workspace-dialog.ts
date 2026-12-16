import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { provideIcons } from '@ng-icons/core';
import { lucideX } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import {
  form,
  FormField,
  FormRoot,
  minLength,
  required,
} from '@angular/forms/signals';
import { Router } from '@angular/router';
import { whitespace } from '@_shared/validators';
import { WorkspaceMutation } from '@core/mutations';
import { injectMutation } from '@tanstack/angular-query-experimental';

const EMPTY_WORKSPACE = {
  workspaceName: '',
  description: '',
};

@Component({
  selector: 'vel-new-workspace-dialog',
  imports: [
    HlmButtonImports,
    HlmDialogImports,
    HlmIconImports,
    HlmInputImports,
    HlmLabelImports,
    HlmFieldImports,
    FormField,
    FormRoot,
  ],
  templateUrl: './new-workspace-dialog.html',
  styleUrl: './new-workspace-dialog.css',
  providers: [provideIcons({ lucideX })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewWorkspaceDialog {
  private readonly workspaceMutation = inject(WorkspaceMutation);
  private readonly router = inject(Router);

  private readonly dialog = viewChild.required(HlmDialog);

  readonly workspaceModel = signal({ ...EMPTY_WORKSPACE });

  readonly mutation = injectMutation(() => ({
    ...this.workspaceMutation.create(),
  }));

  readonly workspaceForm = form(this.workspaceModel, (schemaPath) => {
    required(schemaPath.workspaceName, {
      message: 'Workspace name is required',
    });
    minLength(schemaPath.workspaceName, 3, {
      message: 'Workspace name must be at least 3 characters',
    });
    whitespace(schemaPath.workspaceName, {
      message: 'Workspace name cannot be an empty space',
    });

    required(schemaPath.description, {
      message: 'Description is required',
    });
    minLength(schemaPath.description, 3, {
      message: 'Description must be at least 3 characters',
    });
    whitespace(schemaPath.description, {
      message: 'Description cannot be an empty space',
    });
  });

  open() {
    this.dialog().open();
  }

  close() {
    this.dialog().close(undefined, 0);
  }

  submit(event: SubmitEvent) {
    event.preventDefault();

    this.mutation.mutate(
      {
        name: this.workspaceModel().workspaceName,
        description: this.workspaceModel().description,
      },
      {
        // The dialog lives in the FAB, which the workspace shell keeps alive
        // across the navigation, so reset the form or the next open still shows
        // this workspace's details.
        onSuccess: (workspace) => {
          this.close();
          this.workspaceForm().reset({ ...EMPTY_WORKSPACE });
          void this.router.navigate(['/workspaces', workspace.id]);
        },
      },
    );
  }
}
