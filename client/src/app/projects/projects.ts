import { Component, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { PriorityLevelQuery, ProjectQuery } from '@core/queries';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { params, title } from '@signality/core';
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
import { PlainTextPipe } from '@_shared/pipes';
import { EmptyState } from '@_shared/ui-widgets/empty-state/empty-state';
import { NewProjectDialog } from './new-project-dialog/new-project-dialog';
import { EditProjectDialog } from './edit-project-dialog/edit-project-dialog';
import { DeleteProjectAlertDialog } from './delete-project-alert-dialog/delete-project-alert-dialog';
import { priorityLevelIconMapping } from '@_shared/utils';
import { DateTime } from 'luxon';

@Component({
  selector: 'vel-projects',
  imports: [
    RouterLink,
    HlmTableImports,
    HlmButtonImports,
    HlmInputGroupImports,
    HlmIconImports,
    HlmSkeletonImports,
    PlainTextPipe,
    EmptyState,
    NewProjectDialog,
    EditProjectDialog,
    DeleteProjectAlertDialog,
  ],
  templateUrl: './projects.html',
  styleUrl: './projects.css',
  providers: [provideIcons({ lucidePlus, lucideSearch })],
})
export class Projects {
  private routeParams = params<{ workspaceId: string }>();
  private projectQueryService = inject(ProjectQuery);
  private priorityLevelQueryService = inject(PriorityLevelQuery);

  protected readonly workspaceId = computed(
    () => this.routeParams().workspaceId,
  );
  private readonly noPriorityIcon = lucideMinus;
  protected readonly folderIcon = lucideFolder;

  private readonly pageTitle = title();
  private readonly syncPageTitle = effect(() => {
    this.pageTitle.set('Projects');
  });

  readonly projectQuery = injectQuery(() => ({
    ...this.projectQueryService.getWorkspaceProjects(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly projects = this.projectQuery.data;

  readonly priorityLevelsQuery = injectQuery(() => ({
    ...this.priorityLevelQueryService.getWorkspacePriorityLevels(
      this.workspaceId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined,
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

  formatDueDate(dueDate: string | null) {
    if (!dueDate) return '—';

    return DateTime.fromISO(dueDate).toFormat('MMM d, yyyy');
  }
}
