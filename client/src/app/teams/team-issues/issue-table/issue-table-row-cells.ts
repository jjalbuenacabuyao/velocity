import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectMutation } from '@tanstack/angular-query';
import { params } from '@signality/core';
import { CustomField, Issue, UpdateIssueRequest } from '@_shared/types';
import { IssueMutation } from '@core/mutations';
import {
  IssueColumnConfig,
  IssueColumnId,
} from '../team-issues-view-settings/issue-view-settings';
import { CustomFieldInput } from '@_shared/ui-widgets/custom-field-input/custom-field-input';
import { MilestoneSelection } from '@_shared/ui-widgets/milestone-selection/milestone-selection';
import { StatusSelection } from '@_shared/ui-widgets/status-selection/status-selection';
import { PriorityLevelSelection } from '@_shared/ui-widgets/priority-level-selection/priority-level-selection';
import { AssigneeSelection } from '@_shared/ui-widgets/assignee-selection/assignee-selection';
import { TagSelection } from '@_shared/ui-widgets/tag-selection/tag-selection';
import { SprintSelection } from '@_shared/ui-widgets/sprint-selection/sprint-selection';
import { DateSelection } from '@_shared/ui-widgets/date-selection/date-selection';
import { ProjectSelection } from '@_shared/ui-widgets/project-selection/project-selection';
import { injectIssueOverdue } from '../inject-issue-overdue';
import { IssueCheckbox } from '../issue-checkbox/issue-checkbox';

type IssueUpdate<
  K extends keyof UpdateIssueRequest = keyof UpdateIssueRequest,
> = {
  key: K;
  value: UpdateIssueRequest[K];
};

@Component({
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'div[velIssueTableRowCells]',
  imports: [
    IssueCheckbox,
    RouterLink,
    StatusSelection,
    PriorityLevelSelection,
    AssigneeSelection,
    TagSelection,
    SprintSelection,
    DateSelection,
    ProjectSelection,
    MilestoneSelection,
    CustomFieldInput,
  ],
  templateUrl: './issue-table-row-cells.html',
  host: {
    role: 'row',
    class:
      'group/issue flex h-11 items-stretch overflow-hidden border-b transition-colors hover:bg-muted/50 data-[selected=true]:bg-muted',
    '[attr.data-selected]': 'selected()',
  },
})
export class IssueTableRowCells {
  private issueMutationService = inject(IssueMutation);

  readonly issue = input.required<Issue>();
  readonly columns = input.required<IssueColumnConfig[]>();
  /** The custom field a column shows, if it shows one. */
  readonly customField = input<(id: IssueColumnId) => CustomField | undefined>(
    () => undefined,
  );
  readonly selected = input(false);
  readonly selecting = input(false);
  readonly selectionToggled = output<boolean>();
  protected readonly overdue = injectIssueOverdue(() => this.issue());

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

  protected updateCustomField(fieldId: string, value: string | null) {
    this.issueMutation.mutate({ customFields: { [fieldId]: value } });
  }
}
