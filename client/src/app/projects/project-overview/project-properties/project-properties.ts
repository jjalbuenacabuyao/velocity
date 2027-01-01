import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query';
import { NgIcon } from '@ng-icons/core';
import { lucideMinus, lucideUsers } from '@ng-icons/lucide';
import { HlmProgressImports } from '@spartan-ng/helm/progress';
import { PriorityLevelQuery } from '@core/queries';
import { Project, TeamProject, UpdateProjectRequest } from '@_shared/types';
import { colorTextMapping, priorityLevelIconMapping } from '@_shared/utils';
import { ShortDatePipe } from '@_shared/pipes';
import { DateSelection } from '@_shared/ui-widgets/date-selection/date-selection';
import { PriorityLevelSelection } from '@_shared/ui-widgets/priority-level-selection/priority-level-selection';
import { ProjectHealthBadge } from '@_shared/ui-widgets/project-health/project-health';

export type ProjectProgress = Pick<
  TeamProject,
  'issueCount' | 'doneIssueCount' | 'donePercentage'
>;

@Component({
  selector: 'vel-project-properties',
  imports: [
    DateSelection,
    HlmProgressImports,
    NgIcon,
    PriorityLevelSelection,
    ProjectHealthBadge,
    RouterLink,
    ShortDatePipe,
  ],
  templateUrl: './project-properties.html',
})
export class ProjectProperties {
  readonly workspaceId = input.required<string>();
  readonly project = input.required<Project>();
  readonly canEdit = input(false);
  /** Null for someone who can't see the project's issues. */
  readonly progress = input.required<ProjectProgress | null>();
  readonly ownIssuesOnly = input(false);

  readonly changed = output<UpdateProjectRequest>();

  private readonly priorityLevelQueryService = inject(PriorityLevelQuery);

  protected readonly teamIcon = lucideUsers;

  private readonly priorityLevelsQuery = injectQuery(() =>
    this.priorityLevelQueryService.getWorkspacePriorityLevels(
      this.workspaceId(),
    ),
  );
  protected readonly priority = computed(() => {
    const level = this.priorityLevelsQuery
      .data()
      ?.find(({ id }) => id === this.project().priorityLevelId);

    return {
      label: level?.name ?? 'No priority',
      icon: priorityLevelIconMapping[level?.icon ?? ''] ?? lucideMinus,
      colorClass:
        colorTextMapping[level?.color ?? 'gray'] ?? colorTextMapping['gray'],
    };
  });
}
