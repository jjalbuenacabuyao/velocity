import { Component, computed, inject, input } from '@angular/core';
import { injectMutation } from '@tanstack/angular-query';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideTrash } from '@ng-icons/lucide';
import { HlmAlertDialogImports } from '@spartan-ng/helm/alert-dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { ProjectMutation } from '@core/mutations';
import { params } from '@signality/core';

@Component({
  selector: 'vel-delete-project-alert-dialog',
  imports: [HlmAlertDialogImports, HlmButtonImports, NgIcon],
  templateUrl: './delete-project-alert-dialog.html',
  styleUrl: './delete-project-alert-dialog.css',
  viewProviders: [provideIcons({ lucideTrash })],
})
export class DeleteProjectAlertDialog {
  private projectMutationService = inject(ProjectMutation);

  readonly projectId = input.required<string>();

  private routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly projectMutation = injectMutation(() => ({
    ...this.projectMutationService.delete(
      this.workspaceId() ?? '',
      this.projectId(),
    ),
  }));
}
