import { Component, inject, input, output } from '@angular/core';
import { injectMutation } from '@tanstack/angular-query';
import { HlmAlertDialogImports } from '@spartan-ng/helm/alert-dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { ScrumTaskMutation } from '@core/mutations';
import { ScrumTask } from '@_shared/types';

@Component({
  selector: 'vel-delete-scrum-task-alert-dialog',
  imports: [HlmAlertDialogImports, HlmButtonImports],
  templateUrl: './delete-scrum-task-alert-dialog.html',
})
export class DeleteScrumTaskAlertDialog {
  readonly workspaceId = input.required<string>();
  readonly task = input.required<ScrumTask>();
  readonly deleted = output<void>();

  private readonly scrumTaskMutation = inject(ScrumTaskMutation);

  private readonly mutation = injectMutation(() =>
    this.scrumTaskMutation.delete(this.workspaceId(), this.task().userId),
  );

  protected delete() {
    this.mutation.mutate(this.task().id);
    this.deleted.emit();
  }
}
