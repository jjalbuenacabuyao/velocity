import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { params } from '@signality/core';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideArrowLeftToLine, lucideArrowRightToLine } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { IssueMutation } from '../../../libs/mutations';
import { Issue, UpdateIssueRequest } from '../../../libs/types';
import { PriorityLevelSelection } from '../../../libs/ui/priority-level-selection/priority-level-selection';
import { StatusSelection } from '../../../libs/ui/status-selection/status-selection';
import { AssigneeSelection } from '../../../libs/ui/assignee-selection/assignee-selection';
import { TagSelection } from '../../../libs/ui/tag-selection/tag-selection';
import { SprintPlanningFieldConfig, SprintPlanningFieldId } from '../sprint-planning-field-config';

type IssueUpdate<
  K extends keyof UpdateIssueRequest = keyof UpdateIssueRequest,
> = {
  key: K;
  value: UpdateIssueRequest[K];
};

@Component({
  selector: 'vel-sprint-planning-issue-row',
  imports: [
    PriorityLevelSelection,
    StatusSelection,
    AssigneeSelection,
    TagSelection,
    HlmButtonImports,
    HlmTooltipImports,
    NgIcon,
    RouterLink,
  ],
  templateUrl: './sprint-planning-issue-row.html',
  styleUrl: './sprint-planning-issue-row.css',
  viewProviders: [
    provideIcons({ lucideArrowRightToLine, lucideArrowLeftToLine }),
  ],
})
export class SprintPlanningIssueRow {
  private issueMutationService = inject(IssueMutation);

  readonly issue = input.required<Issue>();
  readonly fieldConfig = input.required<SprintPlanningFieldConfig[]>();
  // The sprint issues should move into/out of when the move button is used;
  // null means there's no active sprint to move into (button hidden).
  readonly activeSprintId = input<string | null>(null);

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

  protected readonly visibleFieldIds = computed(
    () =>
      new Set(
        this.fieldConfig()
          .filter((field) => field.visible)
          .map((field) => field.id),
      ),
  );

  protected readonly inSprint = computed(
    () =>
      this.activeSprintId() !== null &&
      this.issue().sprintId === this.activeSprintId(),
  );

  isVisible(id: SprintPlanningFieldId): boolean {
    return this.visibleFieldIds().has(id);
  }

  update<K extends keyof UpdateIssueRequest>(req: IssueUpdate<K>) {
    if (this.issue()[req.key] === req.value) return;

    const { key, value } = req;
    const updateRequest = { [key]: value } as Pick<UpdateIssueRequest, K>;

    this.issueMutation.mutate(updateRequest);
  }

  moveToBacklog() {
    this.update({ key: 'sprintId', value: null });
  }

  moveToSprint() {
    const sprintId = this.activeSprintId();
    if (!sprintId) return;

    this.update({ key: 'sprintId', value: sprintId });
  }
}
