import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideInbox, lucideSearch } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmProgressImports } from '@spartan-ng/helm/progress';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { SprintQuery } from '@core/queries';
import { injectIssueRealtime, injectSprintRealtime } from '@core/realtime';
import { injectPageTitle } from '@core/navigation/page-title';
import { injectTeamPermissions } from '@core/permissions/team-permission';
import { SprintStatusChange } from '@_shared/types';
import { EmptyState } from '@_shared/ui-widgets/empty-state/empty-state';
import { sortSprints } from '@_shared/utils';
import { SprintStatusDialogs } from '../team-sprint-planning/sprint-status-dialogs/sprint-status-dialogs';
import { NewSprintPopover } from './new-sprint-popover/new-sprint-popover';
import { SprintStatusCell } from './sprint-status-cell/sprint-status-cell';
import { ShortDatePipe } from '@_shared/pipes';

@Component({
  selector: 'vel-team-sprints',
  imports: [
    ShortDatePipe,
    RouterLink,
    NgIcon,
    HlmButtonImports,
    HlmIconImports,
    HlmInputGroupImports,
    HlmProgressImports,
    HlmSkeletonImports,
    HlmTableImports,
    EmptyState,
    SprintStatusDialogs,
    NewSprintPopover,
    SprintStatusCell,
  ],
  templateUrl: './team-sprints.html',
  styleUrl: './team-sprints.css',
  providers: [provideIcons({ lucideSearch })],
  host: { class: 'flex h-full flex-col' },
})
export class TeamSprints {
  private readonly sprintQueryService = inject(SprintQuery);
  // Issues move the counts in the Progress column.
  private readonly realtimeIssues = injectIssueRealtime();
  private readonly realtimeSprints = injectSprintRealtime();
  private readonly permissions = injectTeamPermissions();
  protected readonly canManageSprints = this.permissions.canManageSprints;
  protected readonly canPlanSprints = this.permissions.canPlanSprints;
  protected readonly seesOwnIssuesOnly = this.permissions.seesOwnIssuesOnly;

  readonly workspaceId = input.required<string>();
  readonly teamId = input.required<string>();

  private readonly sprintsQuery = injectQuery(() => ({
    ...this.sprintQueryService.getTeamSprints(
      this.workspaceId(),
      this.teamId(),
    ),
  }));
  private readonly progressQuery = injectQuery(() => ({
    ...this.sprintQueryService.getTeamSprintsWithProgress(
      this.workspaceId(),
      this.teamId(),
    ),
  }));

  private readonly syncPageTitle = injectPageTitle(() => 'Sprints');

  protected readonly changing = signal<SprintStatusChange | null>(null);
  protected readonly search = signal('');
  protected readonly isPending = this.sprintsQuery.isPending;
  protected readonly isError = this.sprintsQuery.isError;
  protected readonly hasSprints = computed(
    () => (this.sprintsQuery.data()?.length ?? 0) > 0,
  );

  protected readonly rows = computed(() => {
    const term = this.search().trim().toLowerCase();
    const progress = new Map(
      this.progressQuery.data()?.map((sprint) => [sprint.id, sprint]),
    );

    return sortSprints(this.sprintsQuery.data() ?? [])
      .filter((sprint) => sprint.title.toLowerCase().includes(term))
      .map((sprint) => ({ sprint, progress: progress.get(sprint.id) }));
  });

  protected readonly skeletonRows = [0, 1, 2, 3, 4];
  protected readonly inboxIcon = lucideInbox;
}
