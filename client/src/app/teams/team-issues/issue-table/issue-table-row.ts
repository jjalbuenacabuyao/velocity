import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { params } from '@signality/core';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { Issue, UpdateIssueRequest } from '@_shared/types';
import { IssueMutation } from '@core/mutations';
import { IssueColumnConfig } from '../team-issues-view-settings/issue-view-settings';
import { StatusSelection } from '@_shared/ui-widgets/status-selection/status-selection';
import { PriorityLevelSelection } from '@_shared/ui-widgets/priority-level-selection/priority-level-selection';
import { AssigneeSelection } from '@_shared/ui-widgets/assignee-selection/assignee-selection';
import { TagSelection } from '@_shared/ui-widgets/tag-selection/tag-selection';
import { SprintSelection } from '@_shared/ui-widgets/sprint-selection/sprint-selection';
import { DateSelection } from '@_shared/ui-widgets/date-selection/date-selection';
import { ProjectSelection } from '@_shared/ui-widgets/project-selection/project-selection';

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
