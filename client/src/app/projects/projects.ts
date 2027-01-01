import { Component, computed, inject, signal, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query';
import { PriorityLevelQuery, ProjectQuery } from '@core/queries';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { provideIcons } from '@ng-icons/core';
import { lucideFolder, lucideMinus, lucideSearch } from '@ng-icons/lucide';
import { PlainTextPipe, ShortDatePipe } from '@_shared/pipes';
import { EmptyState } from '@_shared/ui-widgets/empty-state/empty-state';
import { NoMatches } from '@_shared/ui-widgets/no-matches/no-matches';
import { ProjectHealthBadge } from '@_shared/ui-widgets/project-health/project-health';
import { ProjectsViewSwitch } from './projects-view-switch/projects-view-switch';
import { NewProjectPopover } from './new-project-popover/new-project-popover';
import { EditProjectDialog } from './edit-project-dialog/edit-project-dialog';
import { DeleteProjectAlertDialog } from './delete-project-alert-dialog/delete-project-alert-dialog';
import { priorityLevelIconMapping } from '@_shared/utils';
import { injectPageTitle } from '@core/navigation/page-title';
import { injectManagedTeams } from '@core/permissions/managed-teams';

@Component({
  selector: 'vel-projects',
  imports: [
    ShortDatePipe,
    RouterLink,
    HlmTableImports,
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
    ProjectsViewSwitch,
  ],
  templateUrl: './projects.html',
  styleUrl: './projects.css',
  providers: [provideIcons({ lucideSearch })],
})
export class Projects {
  readonly workspaceId = input.required<string>();
  private projectQueryService = inject(ProjectQuery);
  private priorityLevelQueryService = inject(PriorityLevelQuery);
  private readonly noPriorityIcon = lucideMinus;
  protected readonly folderIcon = lucideFolder;

  private readonly managedTeams = injectManagedTeams();
  protected readonly canCreate = computed(
    () => !!this.managedTeams.teams()?.length,
  );
  protected readonly canManage = this.managedTeams.canManage;

  private readonly syncPageTitle = injectPageTitle(() => 'Projects');

  readonly projectQuery = injectQuery(() => ({
    ...this.projectQueryService.getWorkspaceProjects(this.workspaceId()),
  }));
  readonly projects = this.projectQuery.data;

  readonly priorityLevelsQuery = injectQuery(() => ({
    ...this.priorityLevelQueryService.getWorkspacePriorityLevels(
      this.workspaceId(),
    ),
  }));
  readonly priorityLevels = this.priorityLevelsQuery.data;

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
