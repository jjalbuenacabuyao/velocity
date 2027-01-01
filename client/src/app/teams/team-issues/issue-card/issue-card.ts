import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectMutation } from '@tanstack/angular-query';
import { Issue, UpdateIssueRequest } from '@_shared/types';
import { AssigneeSelection } from '@_shared/ui-widgets/assignee-selection/assignee-selection';
import { DateSelection } from '@_shared/ui-widgets/date-selection/date-selection';
import { PriorityLevelSelection } from '@_shared/ui-widgets/priority-level-selection/priority-level-selection';
import { StatusSelection } from '@_shared/ui-widgets/status-selection/status-selection';
import { TagSelection } from '@_shared/ui-widgets/tag-selection/tag-selection';
import { IssueMutation } from '@core/mutations';
import { params } from '@signality/core';
import { injectIssueOverdue } from '../inject-issue-overdue';
import { IssueCheckbox } from '../issue-checkbox/issue-checkbox';

type IssueUpdate<
  K extends keyof UpdateIssueRequest = keyof UpdateIssueRequest,
> = {
  key: K;
  value: UpdateIssueRequest[K];
};

@Component({
  selector: 'vel-issue-card',
  imports: [
    AssigneeSelection,
    DateSelection,
    IssueCheckbox,
    PriorityLevelSelection,
    RouterLink,
    StatusSelection,
    TagSelection,
  ],
  templateUrl: './issue-card.html',
  styleUrl: './issue-card.css',
})
export class IssueCard {
  private readonly issueMutationService = inject(IssueMutation);

  readonly issue = input.required<Issue>();
  readonly selected = input(false);
  readonly selecting = input(false);
  readonly selectionToggled = output<boolean>();
  protected readonly overdue = injectIssueOverdue(() => this.issue());

  private readonly routeParams = params<{
    workspaceId: string;
    teamId: string;
  }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly teamId = computed(() => this.routeParams().teamId);

  readonly issueMutation = injectMutation(() => ({
    ...this.issueMutationService.update(
      this.workspaceId()!,
      this.issue().id,
      this.teamId(),
    ),
  }));

  protected readonly issueRoute = computed(() => [
    '/workspaces',
    this.issue().workspaceId,
    'teams',
    this.issue().teamId,
    'issues',
    this.issue().id,
  ]);

  update<K extends keyof UpdateIssueRequest>(req: IssueUpdate<K>) {
    if (this.issue()[req.key] === req.value) return;

    const { key, value } = req;
    const updateRequest = { [key]: value } as Pick<UpdateIssueRequest, K>;

    this.issueMutation.mutate(updateRequest);
  }
}
