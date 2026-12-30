import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideArrowUpRight } from '@ng-icons/lucide';
import { params } from '@signality/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { injectMutation, injectQuery } from '@tanstack/angular-query';
import { IssueMutation } from '@core/mutations';
import { SprintQuery } from '@core/queries';
import { Issue, UpdateIssueRequest } from '@_shared/types';
import { StatusSelection } from '@_shared/ui-widgets/status-selection/status-selection';
import { AssigneeSelection } from '@_shared/ui-widgets/assignee-selection/assignee-selection';
import { PriorityLevelSelection } from '@_shared/ui-widgets/priority-level-selection/priority-level-selection';
import { DateSelection } from '@_shared/ui-widgets/date-selection/date-selection';
import { ProjectSelection } from '@_shared/ui-widgets/project-selection/project-selection';
import { SprintSelection } from '@_shared/ui-widgets/sprint-selection/sprint-selection';
import { TagSelection } from '@_shared/ui-widgets/tag-selection/tag-selection';
import { StoryPointsSelection } from '@_shared/ui-widgets/story-points-selection/story-points-selection';
import { DonePercentageInput } from '@_shared/ui-widgets/done-percentage-input/done-percentage-input';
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
    SprintSelection,
    TagSelection,
    StoryPointsSelection,
    DonePercentageInput,
    DeleteIssueAlertDialog,
  ],
  templateUrl: './issue-properties.html',
  styleUrl: './issue-properties.css',
})
export class IssueProperties {
  readonly issue = input.required<Issue>();

  readonly inDialog = input(false);

  protected readonly openIcon = lucideArrowUpRight;

  private issueMutationService = inject(IssueMutation);
  private readonly sprintQueryService = inject(SprintQuery);

  private routeParams = params<{ workspaceId: string; issueId: string }>();
  protected readonly workspaceId = computed(
    () => this.routeParams().workspaceId,
  );
  private readonly issueId = computed(() => this.routeParams().issueId);

  readonly issueMutation = injectMutation(() => ({
    ...this.issueMutationService.update(this.workspaceId()!, this.issueId()!),
  }));

  private readonly sprintsQuery = injectQuery(() => ({
    ...this.sprintQueryService.getTeamSprints(
      this.workspaceId() ?? '',
      this.issue().teamId,
    ),
    enabled: this.workspaceId() !== undefined,
  }));
  protected readonly sprint = computed(() =>
    this.sprintsQuery
      .data()
      ?.find((sprint) => sprint.id === this.issue().sprintId),
  );

  updateIssue(req: UpdateIssueRequest) {
    this.issueMutation.mutate(req);
  }
}
