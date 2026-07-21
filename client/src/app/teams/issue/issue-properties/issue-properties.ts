import { Component, computed, inject, input } from '@angular/core';
import { params } from '@signality/core';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { IssueMutation } from '@core/mutations';
import { Issue, UpdateIssueRequest } from '@_shared/types';
import { StatusSelection } from '@_shared/ui-widgets/status-selection/status-selection';
import { AssigneeSelection } from '@_shared/ui-widgets/assignee-selection/assignee-selection';
import { PriorityLevelSelection } from '@_shared/ui-widgets/priority-level-selection/priority-level-selection';
import { DateSelection } from '@_shared/ui-widgets/date-selection/date-selection';
import { ProjectSelection } from '@_shared/ui-widgets/project-selection/project-selection';
import { TagSelection } from '@_shared/ui-widgets/tag-selection/tag-selection';
import { StoryPointsSelection } from '@_shared/ui-widgets/story-points-selection/story-points-selection';
import { DonePercentageInput } from '@_shared/ui-widgets/done-percentage-input/done-percentage-input';
import { DeleteIssueAlertDialog } from '../delete-issue-alert-dialog/delete-issue-alert-dialog';

@Component({
  selector: 'vel-issue-properties',
  imports: [
    StatusSelection,
    AssigneeSelection,
    PriorityLevelSelection,
    DateSelection,
    ProjectSelection,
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

  private issueMutationService = inject(IssueMutation);

  private routeParams = params<{ workspaceId: string; issueId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly issueId = computed(() => this.routeParams().issueId);

  readonly issueMutation = injectMutation(() => ({
    ...this.issueMutationService.update(this.workspaceId()!, this.issueId()!),
  }));

  updateIssue(req: UpdateIssueRequest) {
    this.issueMutation.mutate(req);
  }
}
