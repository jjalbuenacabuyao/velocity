import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { params } from '@signality/core';
import { injectMutation } from '@tanstack/angular-query';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowLeftToLine,
  lucideArrowRightToLine,
  lucideCornerLeftUp,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCheckboxImports } from '@spartan-ng/helm/checkbox';
import { IssueMutation } from '@core/mutations';
import { Issue, UpdateIssueRequest } from '@_shared/types';
import { PriorityLevelSelection } from '@_shared/ui-widgets/priority-level-selection/priority-level-selection';
import { StatusSelection } from '@_shared/ui-widgets/status-selection/status-selection';
import { AssigneeSelection } from '@_shared/ui-widgets/assignee-selection/assignee-selection';
import { TagSelection } from '@_shared/ui-widgets/tag-selection/tag-selection';
import { StoryPointsSelection } from '@_shared/ui-widgets/story-points-selection/story-points-selection';
import {
  SPRINT_PLANNING_FIELDS,
  SprintPlanningFieldConfig,
  SprintPlanningFieldId,
} from '../sprint-planning-field-config';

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
    StoryPointsSelection,
    HlmButtonImports,
    HlmCheckboxImports,
    NgIcon,
    RouterLink,
  ],
  templateUrl: './sprint-planning-issue-row.html',
  styleUrl: './sprint-planning-issue-row.css',
  viewProviders: [
    provideIcons({
      lucideArrowRightToLine,
      lucideArrowLeftToLine,
      lucideCornerLeftUp,
    }),
  ],
})
export class SprintPlanningIssueRow {
  private issueMutationService = inject(IssueMutation);

  readonly issue = input.required<Issue>();
  readonly fieldConfig = input.required<SprintPlanningFieldConfig[]>();
  // Null when the issue can't be moved from here.
  readonly activeSprintId = input<string | null>(null);
  // The sprint to move the issue into, or null for the backlog.
  readonly moved = output<string | null>();
  readonly selected = input(false);
  // Whether any issue in the same list is selected.
  readonly selecting = input(false);
  // Emits whether shift was held, to select every issue in between.
  readonly selectionToggled = output<boolean>();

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

  // A plain record rather than a template-called `isVisible(id)` method, so the
  // template reads `visible().status` (one memoized computed) instead of
  // re-running a lookup per field on every change-detection pass.
  protected readonly visible = computed(() => {
    const visible = {} as Record<SprintPlanningFieldId, boolean>;
    for (const field of SPRINT_PLANNING_FIELDS) visible[field.id] = false;
    for (const field of this.fieldConfig()) visible[field.id] = field.visible;

    return visible;
  });

  protected readonly inSprint = computed(
    () =>
      this.activeSprintId() !== null &&
      this.issue().sprintId === this.activeSprintId(),
  );

  update<K extends keyof UpdateIssueRequest>(req: IssueUpdate<K>) {
    if (this.issue()[req.key] === req.value) return;

    const { key, value } = req;
    const updateRequest = { [key]: value } as Pick<UpdateIssueRequest, K>;

    this.issueMutation.mutate(updateRequest);
  }
}
