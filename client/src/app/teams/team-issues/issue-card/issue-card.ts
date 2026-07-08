import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { Issue, UpdateIssueRequest } from '../../../libs/types';
import { AssigneeSelection } from '../../../libs/ui/assignee-selection/assignee-selection';
import { DateSelection } from '../../../libs/ui/date-selection/date-selection';
import { PriorityLevelSelection } from '../../../libs/ui/priority-level-selection/priority-level-selection';
import { StatusSelection } from '../../../libs/ui/status-selection/status-selection';
import { TagSelection } from '../../../libs/ui/tag-selection/tag-selection';
import { SubIssueSelection } from '../../../libs/ui/sub-issue-selection/sub-issue-selection';
import { IssueMutation } from '../../../libs/mutations';
import { params } from '@signality/core';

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
    PriorityLevelSelection,
    RouterLink,
    StatusSelection,
    TagSelection,
    SubIssueSelection,
  ],
  templateUrl: './issue-card.html',
  styleUrl: './issue-card.css',
})
export class IssueCard {
  private readonly issueMutationService = inject(IssueMutation);

  readonly issue = input.required<Issue>();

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

  protected readonly hasSubIssues = computed(
    () => (this.issue().subIssueIds?.length ?? 0) > 0,
  );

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
