import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { params } from '@signality/core';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { Issue, UpdateIssueRequest } from '../../../libs/types';
import { IssueMutation } from '../../../libs/mutations';
import { IssueColumnConfig } from '../team-issues-view-settings/issue-view-settings';
import { StatusSelection } from '../../../libs/ui/status-selection/status-selection';
import { PriorityLevelSelection } from '../../../libs/ui/priority-level-selection/priority-level-selection';
import { AssigneeSelection } from '../../../libs/ui/assignee-selection/assignee-selection';
import { TagSelection } from '../../../libs/ui/tag-selection/tag-selection';
import { SprintSelection } from '../../../libs/ui/sprint-selection/sprint-selection';
import { DateSelection } from '../../../libs/ui/date-selection/date-selection';
import { ProjectSelection } from '../../../libs/ui/project-selection/project-selection';

type IssueUpdate<
  K extends keyof UpdateIssueRequest = keyof UpdateIssueRequest,
> = {
  key: K;
  value: UpdateIssueRequest[K];
};

@Component({
  // An attribute selector on <tr> is required for valid table markup (mirrors
  // Angular CDK/Material's `tr[cdk-row]`); the element-selector convention does
  // not apply to table-row components.
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'tr[velIssueTableRow]',
  imports: [
    RouterLink,
    HlmTableImports,
    StatusSelection,
    PriorityLevelSelection,
    AssigneeSelection,
    TagSelection,
    SprintSelection,
    DateSelection,
    ProjectSelection,
  ],
  templateUrl: './issue-table-row.html',
})
export class IssueTableRow {
  private issueMutationService = inject(IssueMutation);

  readonly issue = input.required<Issue>();
  readonly columns = input.required<IssueColumnConfig[]>();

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
