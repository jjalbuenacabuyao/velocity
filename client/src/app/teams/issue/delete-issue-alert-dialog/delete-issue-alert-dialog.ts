import { Component, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { injectMutation } from '@tanstack/angular-query';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideTrash } from '@ng-icons/lucide';
import { HlmAlertDialogImports } from '@spartan-ng/helm/alert-dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { IssueMutation } from '@core/mutations';
import { IssueOrigin } from '@core/navigation/issue-origin';
import { IssueOverlay } from '@core/navigation/issue-overlay';
import { Issue } from '@_shared/types';

@Component({
  selector: 'vel-delete-issue-alert-dialog',
  imports: [HlmAlertDialogImports, HlmButtonImports, HlmTooltipImports, NgIcon],
  templateUrl: './delete-issue-alert-dialog.html',
  styleUrl: './delete-issue-alert-dialog.css',
  viewProviders: [provideIcons({ lucideTrash })],
})
export class DeleteIssueAlertDialog {
  private issueMutationService = inject(IssueMutation);
  private router = inject(Router);
  private issueOrigin = inject(IssueOrigin);
  private issueOverlay = inject(IssueOverlay);

  readonly issue = input.required<Issue>();
  readonly disabled = input(false);

  readonly deleteIssueMutation = injectMutation(() => ({
    ...this.issueMutationService.delete(
      this.issue().workspaceId,
      this.issue().teamId,
    ),
  }));

  deleteIssue() {
    const { id, workspaceId, teamId } = this.issue();
    const sprint = this.issueOrigin.openedFromSprint();
    this.deleteIssueMutation.mutate(id, {
      onSuccess: () => {
        if (this.issueOverlay.issueId() === id) {
          this.issueOverlay.close();
          return;
        }

        void this.router.navigate([
          '/workspaces',
          workspaceId,
          'teams',
          teamId,
          ...(sprint ? ['sprints', sprint.sprintId] : ['issues']),
        ]);
      },
    });
  }
}
