import { Component, computed, inject, input } from '@angular/core';
import { params } from '@signality/core';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideTrash } from '@ng-icons/lucide';
import { HlmAlertDialogImports } from '@spartan-ng/helm/alert-dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { TeamMutation } from '../../../libs/mutations';

@Component({
  selector: 'vel-delete-team-alert-dialog',
  imports: [HlmAlertDialogImports, HlmButtonImports, HlmTooltipImports, NgIcon],
  templateUrl: './delete-team-alert-dialog.html',
  styleUrl: './delete-team-alert-dialog.css',
  viewProviders: [provideIcons({ lucideTrash })],
})
export class DeleteTeamAlertDialog {
  private teamMutationService = inject(TeamMutation);

  readonly teamId = input.required<string>();
  readonly teamName = input.required<string>();
  readonly disabled = input(false);

  private routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly deleteTeamMutation = injectMutation(() => ({
    ...this.teamMutationService.delete(this.workspaceId()!),
  }));

  deleteTeam() {
    this.deleteTeamMutation.mutate(this.teamId());
  }
}
