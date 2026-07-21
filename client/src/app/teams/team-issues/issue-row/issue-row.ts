import { Component, computed, inject, input } from '@angular/core';
import { Issue, UpdateIssueRequest } from '@_shared/types';
import { PriorityLevelSelection } from '@_shared/ui-widgets/priority-level-selection/priority-level-selection';
import { StatusSelection } from '@_shared/ui-widgets/status-selection/status-selection';
import { AssigneeSelection } from '@_shared/ui-widgets/assignee-selection/assignee-selection';
import { TagSelection } from '@_shared/ui-widgets/tag-selection/tag-selection';
import { SprintSelection } from '@_shared/ui-widgets/sprint-selection/sprint-selection';
import { ProjectSelection } from '@_shared/ui-widgets/project-selection/project-selection';
import { DateSelection } from '@_shared/ui-widgets/date-selection/date-selection';
import { SubIssueSelection } from '@_shared/ui-widgets/sub-issue-selection/sub-issue-selection';
import { IssueMutation } from '@core/mutations';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { IssueContextMenu } from '../issue-context-menu/issue-context-menu';
import { RouterLink } from '@angular/router';
import { params } from '@signality/core';
import { BreakpointService } from '@_shared/utils';
import {
  DEFAULT_ISSUE_LIST_FIELDS,
  IssueListFieldConfig,
  IssueListFieldId,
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
  private readonly breakpoint = inject(BreakpointService);
  protected readonly isMobile = this.breakpoint.isMobile;

  readonly issue = input.required<Issue>();
  readonly listFields = input<IssueListFieldConfig[]>(
    DEFAULT_ISSUE_LIST_FIELDS,
  );

  // The row is a single horizontal line; showing every enabled field overflows
  // a phone-width viewport, so below `md` we keep only the assignee inline. The
  // rest stay reachable by opening the issue.
  private static readonly MOBILE_LIST_FIELDS: ReadonlySet<IssueListFieldId> =
    new Set<IssueListFieldId>(['assignee']);

  protected readonly visibleListFields = computed(() => {
    const visible = this.listFields().filter((field) => field.visible);
    if (!this.isMobile()) return visible;

    return visible.filter((field) =>
      IssueRow.MOBILE_LIST_FIELDS.has(field.id),
    );
  });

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
