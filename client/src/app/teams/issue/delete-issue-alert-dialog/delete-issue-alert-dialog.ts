import { Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { params } from '@signality/core';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideTrash } from '@ng-icons/lucide';
import { HlmAlertDialogImports } from '@spartan-ng/helm/alert-dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { IssueMutation } from '../../../libs/mutations';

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

  readonly issueId = input.required<string>();
  readonly disabled = input(false);

  private routeParams = params<{ workspaceId: string; teamId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly teamId = computed(() => this.routeParams().teamId);

  readonly deleteIssueMutation = injectMutation(() => ({
    ...this.issueMutationService.delete(this.workspaceId()!, this.teamId()),
  }));

  deleteIssue() {
    // Navigate off the now-deleted issue back to the team's issue list once the
    // delete succeeds; the mutation's own onSuccess still invalidates caches.
    this.deleteIssueMutation.mutate(this.issueId(), {
      onSuccess: () =>
        this.router.navigate([
          '/workspaces',
          this.workspaceId(),
          'teams',
          this.teamId(),
          'issues',
        ]),
    });
  }
}
