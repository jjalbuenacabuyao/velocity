import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { PriorityLevelQuery, ProjectQuery } from '../../libs/queries';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { params } from '@signality/core';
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
import { EmptyState } from '../../libs/ui/empty-state/empty-state';
import { NewProjectDialog } from '../../projects/new-project-dialog/new-project-dialog';
import { EditProjectDialog } from '../../projects/edit-project-dialog/edit-project-dialog';
import { DeleteProjectAlertDialog } from '../../projects/delete-project-alert-dialog/delete-project-alert-dialog';
import { priorityLevelIconMapping } from '../../libs/utils';
import { DateTime } from 'luxon';

@Component({
  selector: 'vel-team-projects',
  imports: [
    HlmTableImports,
    HlmButtonImports,
    HlmInputGroupImports,
    HlmIconImports,
    HlmSkeletonImports,
    EmptyState,
    NewProjectDialog,
    EditProjectDialog,
    DeleteProjectAlertDialog,
  ],
  templateUrl: './team-projects.html',
  styleUrl: './team-projects.css',
  providers: [provideIcons({ lucidePlus, lucideSearch })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TeamProjects {
  private routeParams = params<{ workspaceId: string; teamId: string }>();
  private projectQueryService = inject(ProjectQuery);
  private priorityLevelQueryService = inject(PriorityLevelQuery);

  readonly workspaceId = computed(() => this.routeParams().workspaceId);
  readonly teamId = computed(() => this.routeParams().teamId);
  private readonly noPriorityIcon = lucideMinus;
  protected readonly folderIcon = lucideFolder;

  readonly projectQuery = injectQuery(() => ({
    ...this.projectQueryService.getTeamProjects(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined && this.teamId() !== undefined,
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

  formatTargetDate(targetDate: string | null) {
    if (!targetDate) return '—';

    return DateTime.fromISO(targetDate).toFormat('MMM d, yyyy');
  }
}
