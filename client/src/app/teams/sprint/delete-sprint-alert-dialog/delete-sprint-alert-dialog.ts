import { Component, computed, inject, input } from '@angular/core';
import { injectMutation } from '@tanstack/angular-query';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideTrash } from '@ng-icons/lucide';
import { HlmAlertDialogImports } from '@spartan-ng/helm/alert-dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { SprintMutation } from '@core/mutations';
import { params } from '@signality/core';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';

@Component({
  selector: 'vel-delete-sprint-alert-dialog',
  imports: [
    HlmAlertDialogImports,
    HlmButtonImports,
    NgIcon,
    HlmTooltipImports,
    HlmTooltipImports,
  ],
  templateUrl: './delete-sprint-alert-dialog.html',
  styleUrl: './delete-sprint-alert-dialog.css',
  viewProviders: [provideIcons({ lucideTrash })],
})
export class DeleteSprintAlertDialog {
  private sprintMutationService = inject(SprintMutation);

  readonly sprintId = input.required<string>();

  private routeParams = params<{ workspaceId: string; teamId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly teamId = computed(() => this.routeParams().teamId);

  readonly sprintMutation = injectMutation(() => ({
    ...this.sprintMutationService.delete(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
      this.sprintId(),
    ),
  }));
}
