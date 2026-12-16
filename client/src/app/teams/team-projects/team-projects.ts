import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { params, title } from '@signality/core';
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
import { DateTime } from 'luxon';
import {
  PriorityLevelQuery,
  ProjectQuery,
  TeamQuery,
} from '@core/queries';
import { priorityLevelIconMapping } from '@_shared/utils';
import { injectTeamPermissions } from '@core/permissions/team-permission';
import { PlainTextPipe } from '@_shared/pipes';
import { EmptyState } from '@_shared/ui-widgets/empty-state/empty-state';
import { NewProjectPopover } from '../team-overview/new-project-popover/new-project-popover';
import { EditProjectDialog } from '../../projects/edit-project-dialog/edit-project-dialog';
import { DeleteProjectAlertDialog } from '../../projects/delete-project-alert-dialog/delete-project-alert-dialog';

@Component({
  selector: 'vel-team-projects-page',
  imports: [
    RouterLink,
    HlmTableImports,
    HlmButtonImports,
    HlmInputGroupImports,
    HlmIconImports,
    HlmSkeletonImports,
    PlainTextPipe,
    EmptyState,
    NewProjectPopover,
    EditProjectDialog,
    DeleteProjectAlertDialog,
  ],
  templateUrl: './team-projects.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [provideIcons({ lucidePlus, lucideSearch })],
})
export class TeamProjectsPage {
  private readonly routeParams = params<{
    workspaceId: string;
    teamId: string;
  }>();
  private readonly projectQueryService = inject(ProjectQuery);
  private readonly priorityLevelQueryService = inject(PriorityLevelQuery);
  private readonly teamQueryService = inject(TeamQuery);

  protected readonly workspaceId = computed(
    () => this.routeParams().workspaceId,
  );
  protected readonly teamId = computed(() => this.routeParams().teamId);

  private readonly permissions = injectTeamPermissions();
  protected readonly canManageTeam = this.permissions.canManageTeam;

  private readonly noPriorityIcon = lucideMinus;
  protected readonly folderIcon = lucideFolder;

  private readonly enabled = computed(
    () => this.workspaceId() !== undefined && this.teamId() !== undefined,
  );

  readonly projectQuery = injectQuery(() => ({
    ...this.projectQueryService.getTeamProjects(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
    enabled: this.enabled(),
  }));
  readonly projects = this.projectQuery.data;

  readonly priorityLevelsQuery = injectQuery(() => ({
    ...this.priorityLevelQueryService.getWorkspacePriorityLevels(
      this.workspaceId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly priorityLevels = this.priorityLevelsQuery.data;

  private readonly teamQuery = injectQuery(() => ({
    ...this.teamQueryService.getTeamById(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
    enabled: this.enabled(),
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

  private readonly pageTitle = title();
  private readonly syncPageTitle = effect(() => {
    const team = this.team();
    if (!team) return;

    this.pageTitle.set(`${team.teamCode} | Projects`);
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
