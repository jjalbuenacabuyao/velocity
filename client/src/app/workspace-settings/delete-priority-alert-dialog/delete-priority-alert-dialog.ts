import { Component, inject, input } from '@angular/core';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideTrash } from '@ng-icons/lucide';
import { HlmAlertDialogImports } from '@spartan-ng/helm/alert-dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { PriorityLevelMutation } from '../../libs/mutations';
import { RouteParams } from '../../libs/store';

@Component({
  selector: 'vel-delete-priority-alert-dialog',
  imports: [HlmAlertDialogImports, HlmButtonImports, NgIcon],
  templateUrl: './delete-priority-alert-dialog.html',
  styleUrl: './delete-priority-alert-dialog.css',
  viewProviders: [provideIcons({ lucideTrash })],
})
export class DeletePriorityAlertDialog {
  private priorityLevelMutationService = inject(PriorityLevelMutation);
  private routeParams = inject(RouteParams);

  readonly priorityLevelId = input.required<string>();

  private workspaceId = this.routeParams.workspaceId;

  readonly priorityLevelMutation = injectMutation(() => ({
    ...this.priorityLevelMutationService.delete(this.workspaceId()!, this.priorityLevelId()),
  }));
}
