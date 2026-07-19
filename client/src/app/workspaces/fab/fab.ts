import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus } from '@ng-icons/lucide';
import { params } from '@signality/core';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { NewWorkspaceDialog } from '../new-workspace-dialog/new-workspace-dialog';
import { NewIssueDialog } from '../new-issue-dialog/new-issue-dialog';
import { NewTeamDialog } from '../new-team-dialog/new-team-dialog';
import { NewProjectDialog } from '../../projects/new-project-dialog/new-project-dialog';
import { NewSprintDialog } from '../../teams/team-sprints/new-sprint-dialog/new-sprint-dialog';
import { CurrentUserQuery, TeamQuery, UserQuery } from '../../libs/queries';

@Component({
  selector: 'vel-fab',
  imports: [
    HlmButton,
    HlmDropdownMenuImports,
    NgIcon,
    NewWorkspaceDialog,
    NewIssueDialog,
    NewTeamDialog,
    NewProjectDialog,
    NewSprintDialog,
  ],
  templateUrl: './fab.html',
  styleUrl: './fab.css',
  viewProviders: [provideIcons({ lucidePlus })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Fab {
  private readonly currentUserQuery = inject(CurrentUserQuery);
  private readonly userQuery = inject(UserQuery);
  private readonly teamQuery = inject(TeamQuery);

  private readonly routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  private readonly meQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMe(),
  }));
  private readonly me = this.meQuery.data;

  private readonly membersQuery = injectQuery(() => ({
    ...this.userQuery.getWorkspaceMembers(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  private readonly members = this.membersQuery.data;

  private readonly isAdmin = computed(
    () =>
      this.members()?.find((member) => member.id === this.me()?.id)?.role ===
      'admin',
  );

  private readonly teamRolesQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMyTeamRoles(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  private readonly rolesMap = computed(
    () => new Map((this.teamRolesQuery.data() ?? []).map((r) => [r.teamId, r.role])),
  );

  // Returns all teams for admins and only the caller's teams for members.
  private readonly teamsQuery = injectQuery(() => ({
    ...this.teamQuery.getWorkspaceTeams(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));

  // Teams the user may create a project/sprint in: any team for admins, only
  // led teams otherwise. Also feeds the dialogs' team pickers.
  protected readonly creatableTeams = computed(() => {
    const teams = this.teamsQuery.data() ?? [];
    const admin = this.isAdmin();
    const roles = this.rolesMap();

    return teams.filter((team) => admin || roles.get(team.id) === 'lead');
  });

  protected readonly canCreate = computed(
    () => this.creatableTeams().length > 0,
  );
}
