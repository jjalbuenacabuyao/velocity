import { Component, computed, inject, signal, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { provideIcons } from '@ng-icons/core';
import {
  lucideFolder,
  lucideMinus,
  lucidePlus,
  lucideSearch,
} from '@ng-icons/lucide';
import { PriorityLevelQuery, ProjectQuery, TeamQuery } from '@core/queries';
import { priorityLevelIconMapping } from '@_shared/utils';
import { injectTeamPermissions } from '@core/permissions/team-permission';
import { PlainTextPipe, ShortDatePipe } from '@_shared/pipes';
import { EmptyState } from '@_shared/ui-widgets/empty-state/empty-state';
import { NoMatches } from '@_shared/ui-widgets/no-matches/no-matches';
import { ProjectHealthBadge } from '@_shared/ui-widgets/project-health/project-health';
import { NewProjectPopover } from '../../projects/new-project-popover/new-project-popover';
import { EditProjectDialog } from '../../projects/edit-project-dialog/edit-project-dialog';
import { DeleteProjectAlertDialog } from '../../projects/delete-project-alert-dialog/delete-project-alert-dialog';
import { injectPageTitle } from '@core/navigation/page-title';

@Component({
  selector: 'vel-team-projects-page',
  imports: [
    ShortDatePipe,
    RouterLink,
    HlmTableImports,
    HlmButtonImports,
    HlmInputGroupImports,
    HlmIconImports,
    HlmSkeletonImports,
    PlainTextPipe,
    EmptyState,
    NoMatches,
    NewProjectPopover,
    EditProjectDialog,
    DeleteProjectAlertDialog,
    ProjectHealthBadge,
  ],
  templateUrl: './team-projects.html',
  providers: [provideIcons({ lucidePlus, lucideSearch })],
})
export class TeamProjectsPage {
  readonly workspaceId = input.required<string>();
  readonly teamId = input.required<string>();
  private readonly projectQueryService = inject(ProjectQuery);
  private readonly priorityLevelQueryService = inject(PriorityLevelQuery);
  private readonly teamQueryService = inject(TeamQuery);
  private readonly permissions = injectTeamPermissions();
  protected readonly canManageTeam = this.permissions.canManageTeam;

  private readonly noPriorityIcon = lucideMinus;
  protected readonly folderIcon = lucideFolder;

  readonly projectQuery = injectQuery(() => ({
    ...this.projectQueryService.getTeamProjects(
      this.workspaceId(),
      this.teamId(),
    ),
  }));
  readonly projects = this.projectQuery.data;

  readonly priorityLevelsQuery = injectQuery(() => ({
    ...this.priorityLevelQueryService.getWorkspacePriorityLevels(
      this.workspaceId(),
    ),
  }));
  readonly priorityLevels = this.priorityLevelsQuery.data;

  private readonly teamQuery = injectQuery(() => ({
    ...this.teamQueryService.getTeamById(this.workspaceId(), this.teamId()),
  }));
  private readonly team = this.teamQuery.data;

  readonly isPending = computed(
    () => this.projectQuery.isPending() || this.priorityLevelsQuery.isPending(),
  );
  protected readonly skeletonRows = [0, 1, 2, 3, 4, 5];

  readonly search = signal('');

  readonly filteredProjects = computed(() => {
    const projects = this.projects();
    if (!projects) return [];

    const search = this.search().trim().toLowerCase();
    if (search === '') return projects;

    return projects.filter((project) =>
      project.name.toLowerCase().includes(search),
    );
  });

  private readonly syncPageTitle = injectPageTitle(() => {
    const team = this.team();

    return team && `${team.teamCode} | Projects`;
  });

  updateSearch(value: string) {
    this.search.set(value);
  }

  getPriorityIcon(priorityLevelId: string | null) {
    if (!priorityLevelId) return this.noPriorityIcon;

    const priorityLevel = this.priorityLevels()?.find(
      (pl) => pl.id === priorityLevelId,
    );
    if (!priorityLevel) return this.noPriorityIcon;

    return priorityLevelIconMapping[priorityLevel.icon] ?? this.noPriorityIcon;
  }
}
