import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectMutation } from '@tanstack/angular-query';
import { IssueMutation } from '@core/mutations';
import { Issue } from '@_shared/types';
import { AssigneeSelection } from '@_shared/ui-widgets/assignee-selection/assignee-selection';
import { StatusSelection } from '@_shared/ui-widgets/status-selection/status-selection';
import { IssueCheckbox } from '../../../team-issues/issue-checkbox/issue-checkbox';

@Component({
  selector: 'vel-sub-issue-row',
  imports: [AssigneeSelection, IssueCheckbox, RouterLink, StatusSelection],
  templateUrl: './sub-issue-row.html',
  host: { class: 'block min-w-0' },
})
export class SubIssueRow {
  private readonly issueMutationService = inject(IssueMutation);

  readonly issue = input.required<Issue>();
  readonly selected = input.required<boolean>();
  readonly selecting = input.required<boolean>();
  /** Whether Shift was held, to tick the issues in between too. */
  readonly selectionToggled = output<boolean>();

  protected readonly issueRoute = computed(() => [
    '/workspaces',
    this.issue().workspaceId,
    'teams',
    this.issue().teamId,
    'issues',
    this.issue().id,
  ]);

  private readonly updateMutation = injectMutation(() =>
    this.issueMutationService.update(
      this.issue().workspaceId,
      this.issue().id,
      this.issue().teamId,
    ),
  );

  protected setStatus(statusId: string) {
    if (statusId === this.issue().statusId) return;

    this.updateMutation.mutate({ statusId });
  }

  protected setAssignee(assigneeId: string | null) {
    if (assigneeId === this.issue().assigneeId) return;

    this.updateMutation.mutate({ assigneeId });
  }
}
