import { Component, inject, input } from '@angular/core';
import { HlmAlertDialogImports } from '@spartan-ng/helm/alert-dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { StatusMutation } from '../../libs/mutations';
import { RouteParams } from '../../libs/store';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideTrash } from '@ng-icons/lucide';

@Component({
  selector: 'vel-delete-status-alert-dialog',
  imports: [HlmAlertDialogImports, HlmButtonImports, NgIcon],
  templateUrl: './delete-status-alert-dialog.html',
  styleUrl: './delete-status-alert-dialog.css',
  viewProviders: [provideIcons({ lucideTrash })],
})
export class DeleteStatusAlertDialog {
  private statusMutationService = inject(StatusMutation);
  private routeParams = inject(RouteParams);

  readonly statusId = input.required<string>();

  private workspaceId = this.routeParams.workspaceId;

  readonly statusMutation = injectMutation(() => ({
    ...this.statusMutationService.delete(this.workspaceId()!, this.statusId()),
  }));
}
