import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideArrowUpRight } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { injectMutation, injectQuery } from '@tanstack/angular-query';
import { IssueMutation } from '@core/mutations';
import {
  CustomFieldQuery,
  injectProjectMilestones,
  SprintQuery,
} from '@core/queries';
import { Issue, UpdateIssueRequest } from '@_shared/types';
import { compareOrder } from '@_shared/utils';
import { StatusSelection } from '@_shared/ui-widgets/status-selection/status-selection';
import { AssigneeSelection } from '@_shared/ui-widgets/assignee-selection/assignee-selection';
import { PriorityLevelSelection } from '@_shared/ui-widgets/priority-level-selection/priority-level-selection';
import { DateSelection } from '@_shared/ui-widgets/date-selection/date-selection';
import { ProjectSelection } from '@_shared/ui-widgets/project-selection/project-selection';
import { MilestoneSelection } from '@_shared/ui-widgets/milestone-selection/milestone-selection';
import { SprintSelection } from '@_shared/ui-widgets/sprint-selection/sprint-selection';
import { TagSelection } from '@_shared/ui-widgets/tag-selection/tag-selection';
import { StoryPointsSelection } from '@_shared/ui-widgets/story-points-selection/story-points-selection';
import { DonePercentageInput } from '@_shared/ui-widgets/done-percentage-input/done-percentage-input';
import { CustomFieldInput } from '@_shared/ui-widgets/custom-field-input/custom-field-input';
import { DeleteIssueAlertDialog } from '../delete-issue-alert-dialog/delete-issue-alert-dialog';

@Component({
  selector: 'vel-issue-properties',
  imports: [
    RouterLink,
    NgIcon,
    HlmButtonImports,
    HlmTooltipImports,
    StatusSelection,
    AssigneeSelection,
    PriorityLevelSelection,
    DateSelection,
    ProjectSelection,
    MilestoneSelection,
    SprintSelection,
    TagSelection,
    StoryPointsSelection,
    DonePercentageInput,
    CustomFieldInput,
    DeleteIssueAlertDialog,
  ],
  templateUrl: './issue-properties.html',
  styleUrl: './issue-properties.css',
})
export class IssueProperties {
  readonly issue = input.required<Issue>();

  protected readonly openIcon = lucideArrowUpRight;

  private issueMutationService = inject(IssueMutation);
  private readonly sprintQueryService = inject(SprintQuery);
  private readonly customFieldQuery = inject(CustomFieldQuery);

  protected readonly workspaceId = computed(() => this.issue().workspaceId);

  readonly issueMutation = injectMutation(() => ({
    ...this.issueMutationService.update(this.workspaceId(), this.issue().id),
  }));

  private readonly sprintsQuery = injectQuery(() => ({
    ...this.sprintQueryService.getTeamSprints(
      this.workspaceId(),
      this.issue().teamId,
    ),
  }));
  protected readonly sprint = computed(() =>
    this.sprintsQuery
      .data()
      ?.find((sprint) => sprint.id === this.issue().sprintId),
  );

  protected readonly milestones = injectProjectMilestones(
    () => this.issue().projectId,
  );

  private readonly customFieldsQuery = injectQuery(() =>
    this.customFieldQuery.getCustomFields(this.workspaceId()),
  );
  protected readonly customFields = computed(() =>
    [...(this.customFieldsQuery.data() ?? [])].sort((a, b) =>
      compareOrder(a.order, b.order),
    ),
  );

  protected updateCustomField(fieldId: string, value: string | null) {
    this.updateIssue({ customFields: { [fieldId]: value } });
  }

  updateIssue(req: UpdateIssueRequest) {
    this.issueMutation.mutate(req);
  }
}
