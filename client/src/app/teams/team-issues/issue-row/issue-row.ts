import { Component, computed, inject, input } from '@angular/core';
import { Issue, UpdateIssueRequest } from '../../../libs/types';
import { PriorityLevelSelection } from '../../../libs/ui/priority-level-selection/priority-level-selection';
import { StatusSelection } from '../../../libs/ui/status-selection/status-selection';
import { AssigneeSelection } from '../../../libs/ui/assignee-selection/assignee-selection';
import { TagSelection } from '../../../libs/ui/tag-selection/tag-selection';
import { SprintSelection } from '../../../libs/ui/sprint-selection/sprint-selection';
import { ProjectSelection } from '../../../libs/ui/project-selection/project-selection';
import { DateSelection } from '../../../libs/ui/date-selection/date-selection';
import { SubIssueSelection } from '../../../libs/ui/sub-issue-selection/sub-issue-selection';
import { IssueMutation } from '../../../libs/mutations';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { IssueContextMenu } from '../issue-context-menu/issue-context-menu';
import { RouterLink } from '@angular/router';
import { params } from '@signality/core';
import {
  DEFAULT_ISSUE_LIST_FIELDS,
  IssueListFieldConfig,
} from '../team-issues-view-settings/issue-view-settings';

type IssueUpdate<
  K extends keyof UpdateIssueRequest = keyof UpdateIssueRequest,
> = {
  key: K;
  value: UpdateIssueRequest[K];
};

@Component({
  selector: 'vel-issue-row',
  imports: [
    PriorityLevelSelection,
    StatusSelection,
    AssigneeSelection,
    TagSelection,
    SprintSelection,
    ProjectSelection,
    DateSelection,
    SubIssueSelection,
    IssueContextMenu,
    RouterLink,
  ],
  templateUrl: './issue-row.html',
  styleUrl: './issue-row.css',
})
export class IssueRow {
  private issueMutationService = inject(IssueMutation);

  readonly issue = input.required<Issue>();
  readonly listFields = input<IssueListFieldConfig[]>(
    DEFAULT_ISSUE_LIST_FIELDS,
  );

  protected readonly visibleListFields = computed(() =>
    this.listFields().filter((field) => field.visible),
  );

  private routeParams = params<{ workspaceId: string; teamId: string }>();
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
