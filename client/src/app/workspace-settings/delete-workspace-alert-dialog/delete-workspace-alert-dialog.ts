import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { HlmAlertDialogImports } from '@spartan-ng/helm/alert-dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { WorkspaceMutation } from '../../libs/mutations';

@Component({
  selector: 'vel-delete-workspace-alert-dialog',
  imports: [
    HlmAlertDialogImports,
    HlmButtonImports,
    HlmInputImports,
    HlmFieldImports,
  ],
  templateUrl: './delete-workspace-alert-dialog.html',
  styleUrl: './delete-workspace-alert-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeleteWorkspaceAlertDialog {
  private readonly workspaceMutationService = inject(WorkspaceMutation);
  private readonly router = inject(Router);

  readonly workspaceId = input.required<string>();
  readonly workspaceName = input.required<string>();

  readonly confirmation = signal('');
  readonly canDelete = computed(
    () => this.confirmation() === this.workspaceName(),
  );

  readonly deleteMutation = injectMutation(() => ({
    ...this.workspaceMutationService.delete(),
  }));

  delete(ctx: { close: () => void }) {
    if (!this.canDelete()) return;

    this.deleteMutation.mutate(this.workspaceId(), {
      onSuccess: () => {
        ctx.close();
        this.router.navigate(['/workspaces']);
      },
    });
  }
}
