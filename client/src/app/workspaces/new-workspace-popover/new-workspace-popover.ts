import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import type { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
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
  selector: 'vel-new-workspace-popover',
  imports: [
    HlmButtonImports,
    HlmPopoverImports,
    HlmInputImports,
    HlmLabelImports,
    HlmFieldImports,
    FormField,
    FormRoot,
  ],
  templateUrl: './new-workspace-popover.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewWorkspacePopover {
  private readonly workspaceMutation = inject(WorkspaceMutation);
  private readonly router = inject(Router);

  readonly popoverState = signal<BrnDialogState | null>(null);
  readonly anchor = signal<HTMLElement | null>(null);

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

  open(anchor: HTMLElement) {
    this.anchor.set(anchor);
    this.popoverState.set('open');
  }

  onStateChange(state: BrnDialogState) {
    this.popoverState.set(state);
    if (state === 'closed') this.workspaceForm().reset({ ...EMPTY_WORKSPACE });
  }

  submit(event: SubmitEvent) {
    event.preventDefault();

    this.mutation.mutate(
      {
        name: this.workspaceModel().workspaceName,
        description: this.workspaceModel().description,
      },
      {
        // The popover lives in the FAB, which the workspace shell keeps alive
        // across the navigation, so reset the form or the next open still shows
        // this workspace's details.
        onSuccess: (workspace) => {
          this.popoverState.set('closed');
          this.workspaceForm().reset({ ...EMPTY_WORKSPACE });
          void this.router.navigate(['/workspaces', workspace.id]);
        },
      },
    );
  }
}
