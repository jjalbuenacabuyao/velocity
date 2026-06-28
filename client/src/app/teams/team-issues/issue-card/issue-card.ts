import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { Issue, UpdateIssueRequest } from '../../../libs/types';
import { AssigneeSelection } from '../../../libs/ui/assignee-selection/assignee-selection';
import { DateSelection } from '../../../libs/ui/date-selection/date-selection';
import { PriorityLevelSelection } from '../../../libs/ui/priority-level-selection/priority-level-selection';
import { StatusSelection } from '../../../libs/ui/status-selection/status-selection';
import { TagSelection } from '../../../libs/ui/tag-selection/tag-selection';
import { IssueMutation } from '../../../libs/mutations';
import { RouteParams } from '../../../libs/store';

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
  ],
  templateUrl: './issue-card.html',
  styleUrl: './issue-card.css',
})
export class IssueCard {
  private readonly routeParams = inject(RouteParams);
  private readonly issueMutationService = inject(IssueMutation);

  readonly issue = input.required<Issue>();

  private readonly workspaceId = this.routeParams.workspaceId;
  private readonly teamId = this.routeParams.teamId;

  readonly issueMutation = injectMutation(() => ({
    ...this.issueMutationService.update(
      this.workspaceId()!,
      this.issue().id,
      this.teamId(),
    ),
  }));

  update<K extends keyof UpdateIssueRequest>(req: IssueUpdate<K>) {
    if (this.issue()[req.key] === req.value) return;

    const { key, value } = req;
    const updateRequest = { [key]: value } as Pick<UpdateIssueRequest, K>;

    this.issueMutation.mutate(updateRequest);
  }
}
