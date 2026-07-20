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
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideSearch, lucideUsersRound } from '@ng-icons/lucide';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { CurrentUserQuery, TeamQuery, UserQuery } from '../../libs/queries';
import { EmptyState } from '../../libs/ui/empty-state/empty-state';
import { PlainTextPipe } from '../../libs/pipes';
import { NewTeamDialog } from '../../workspaces/new-team-dialog/new-team-dialog';
import { DeleteTeamAlertDialog } from './delete-team-alert-dialog/delete-team-alert-dialog';
import { Team } from '../../libs/types';

@Component({
  selector: 'vel-workspace-teams',
  imports: [
    RouterLink,
    HlmTableImports,
    HlmSkeletonImports,
    HlmButtonImports,
    HlmIconImports,
    HlmInputGroupImports,
    NgIcon,
    EmptyState,
    NewTeamDialog,
    DeleteTeamAlertDialog,
    PlainTextPipe,
  ],
  templateUrl: './workspace-teams.html',
  styleUrl: './workspace-teams.css',
  providers: [provideIcons({ lucideSearch, lucideUsersRound })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkspaceTeams {
  protected readonly teamsIcon = lucideUsersRound;
  private readonly routeParams = params<{ workspaceId: string }>();
  private readonly userQuery = inject(UserQuery);
  private readonly currentUserQuery = inject(CurrentUserQuery);
  private readonly teamQuery = inject(TeamQuery);

  readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly membersQuery = injectQuery(() => ({
    ...this.userQuery.getWorkspaceMembers(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  private readonly members = this.membersQuery.data;

  readonly meQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMe(),
  }));
  private readonly me = this.meQuery.data;

  readonly isAdmin = computed(
    () =>
      this.members()?.find((member) => member.id === this.me()?.id)?.role ===
      'admin',
  );

  // Admins list every team in the workspace; everyone else only the teams they
  // belong to. Gate `enabled` on the role inputs so we never fetch before we
  // know which audience the user is in.
  readonly teamsQuery = injectQuery(() => {
    const wsId = this.workspaceId();
    const ready =
      wsId !== undefined &&
      this.me() !== undefined &&
      this.members() !== undefined;

    return {
      ...(this.isAdmin()
        ? this.teamQuery.getWorkspaceTeams(wsId ?? '')
        : this.currentUserQuery.getMyTeams(wsId ?? '')),
      enabled: ready,
    };
  });
  readonly teams = this.teamsQuery.data;

  readonly isPending = computed(() => this.teamsQuery.isPending());
  protected readonly skeletonRows = [0, 1, 2, 3];

  readonly search = signal('');

  readonly filteredTeams = computed(() => {
    const teams = this.teams();
    if (!teams) return [];

    const search = this.search().trim().toLowerCase();
    if (search === '') return teams;

    return teams.filter(
      (team) =>
        team.name.toLowerCase().includes(search) ||
        team.teamCode.toLowerCase().includes(search),
    );
  });

  readonly emptyDescription = computed(() =>
    this.isAdmin()
      ? 'Create a team to organize people and their work.'
      : "You're not a member of any teams in this workspace yet.",
  );

  private readonly pageTitle = title();
  private readonly syncPageTitle = effect(() => {
    this.pageTitle.set('Teams');
  });

  updateSearch(value: string) {
    this.search.set(value);
  }

  trackTeam(team: Team) {
    return team.id;
  }
}
