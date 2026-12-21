import { Component, computed, inject, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query';
import { NgIcon } from '@ng-icons/core';
import { lucideMinus } from '@ng-icons/lucide';
import { HlmProgressImports } from '@spartan-ng/helm/progress';
import { PriorityLevelQuery, ProjectQuery } from '@core/queries';
import { colorTextMapping, priorityLevelIconMapping } from '@_shared/utils';
import { NewProjectPopover } from '../../../projects/new-project-popover/new-project-popover';
import { injectTeamPermissions } from '@core/permissions/team-permission';

@Component({
  selector: 'vel-team-projects',
  imports: [
    DatePipe,
    RouterLink,
    NgIcon,
    HlmProgressImports,
    NewProjectPopover,
  ],
  templateUrl: './team-projects.html',
})
export class TeamProjects {
  readonly workspaceId = input.required<string>();
  readonly teamId = input.required<string>();

  private readonly projectQueryService = inject(ProjectQuery);
  private readonly priorityLevelQueryService = inject(PriorityLevelQuery);

  protected readonly canManageTeam = injectTeamPermissions().canManageTeam;

  private readonly noPriorityIcon = lucideMinus;

  private readonly projectsQuery = injectQuery(() => ({
    ...this.projectQueryService.getTeamProjectsWithProgress(
      this.workspaceId(),
      this.teamId(),
    ),
    enabled: !!this.workspaceId() && !!this.teamId(),
  }));

  private readonly priorityLevelsQuery = injectQuery(() => ({
    ...this.priorityLevelQueryService.getWorkspacePriorityLevels(
      this.workspaceId(),
    ),
    enabled: !!this.workspaceId(),
  }));

  protected readonly projects = computed(() => this.projectsQuery.data() ?? []);

  private priorityLevel(priorityLevelId: string | null) {
    if (!priorityLevelId) return undefined;

    return this.priorityLevelsQuery
      .data()
      ?.find((priorityLevel) => priorityLevel.id === priorityLevelId);
  }

  protected priorityIcon(priorityLevelId: string | null) {
    const icon = this.priorityLevel(priorityLevelId)?.icon;
    if (!icon) return this.noPriorityIcon;

    return priorityLevelIconMapping[icon] ?? this.noPriorityIcon;
  }

  protected issueCountLabel(issueCount: number) {
    return `${issueCount} ${issueCount === 1 ? 'issue' : 'issues'}`;
  }

  protected priorityColorClass(priorityLevelId: string | null) {
    const color = this.priorityLevel(priorityLevelId)?.color;

    return colorTextMapping[color ?? 'gray'] ?? colorTextMapping['gray'];
  }
}
