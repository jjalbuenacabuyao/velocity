import { Component, computed, inject, input } from '@angular/core';
import { params } from '@signality/core';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { IssueMutation } from '../../../libs/mutations';
import { Issue, UpdateIssueRequest } from '../../../libs/types';
import { StatusSelection } from '../../../libs/ui/status-selection/status-selection';
import { AssigneeSelection } from '../../../libs/ui/assignee-selection/assignee-selection';
import { PriorityLevelSelection } from '../../../libs/ui/priority-level-selection/priority-level-selection';
import { DateSelection } from '../../../libs/ui/date-selection/date-selection';
import { ProjectSelection } from '../../../libs/ui/project-selection/project-selection';
import { TagSelection } from '../../../libs/ui/tag-selection/tag-selection';
import { StoryPointsSelection } from '../../../libs/ui/story-points-selection/story-points-selection';
import { DonePercentageInput } from '../../../libs/ui/done-percentage-input/done-percentage-input';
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
