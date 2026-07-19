import { Component, computed, effect, inject, signal } from '@angular/core';
import {
  injectMutation,
  injectQuery,
} from '@tanstack/angular-query-experimental';
import { params, title } from '@signality/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideSearch, lucideTrash, lucideUsers } from '@ng-icons/lucide';
import { EmptyState } from '../../libs/ui/empty-state/empty-state';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSelectImports } from '@spartan-ng/helm/select';
import { HlmAlertDialogImports } from '@spartan-ng/helm/alert-dialog';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { TeamQuery, UserQuery } from '../../libs/queries';
import { TeamMemberMutation } from '../../libs/mutations';
import { injectTeamPermissions } from '../../libs/permissions/team-permission';
import { UserAvatar } from '../../libs/ui/user-avatar/user-avatar';
import { TeamMember, TeamRole, WorkspaceMember } from '../../libs/types';
import { AddTeamMemberPopover } from './add-team-member-popover/add-team-member-popover';

@Component({
  selector: 'vel-team-members',
  imports: [
    HlmTableImports,
    HlmSkeletonImports,
    HlmButtonImports,
    HlmSelectImports,
    HlmAlertDialogImports,
    HlmIconImports,
    HlmInputGroupImports,
    NgIcon,
    UserAvatar,
    AddTeamMemberPopover,
    EmptyState,
  ],
  templateUrl: './team-members.html',
  providers: [provideIcons({ lucideTrash, lucideSearch })],
})
export class TeamMembers {
  protected readonly usersIcon = lucideUsers;
  private readonly routeParams = params<{
    workspaceId: string;
    teamId: string;
  }>();
  private readonly teamQuery = inject(TeamQuery);
  private readonly userQuery = inject(UserQuery);
  private readonly memberMutationService = inject(TeamMemberMutation);

  private readonly permissions = injectTeamPermissions();
  // Team lead or workspace admin — the only ones who can manage members.
  readonly canManage = this.permissions.canManageTeam;

  readonly workspaceId = computed(() => this.routeParams().workspaceId);
  readonly teamId = computed(() => this.routeParams().teamId);

  readonly membersQuery = injectQuery(() => ({
    ...this.teamQuery.getTeamMembers(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined && this.teamId() !== undefined,
  }));
  readonly members = this.membersQuery.data;

  // Shares the `['teams', teamId]` cache the Team wrapper already populates, so
  // this only reads the team for the page title — no extra network call.
  private readonly teamQueryData = injectQuery(() => ({
    ...this.teamQuery.getTeamById(this.workspaceId() ?? '', this.teamId() ?? ''),
    enabled: this.workspaceId() !== undefined && this.teamId() !== undefined,
  }));
  private readonly team = this.teamQueryData.data;

  private readonly pageTitle = title();
  private readonly syncPageTitle = effect(() => {
    const team = this.team();
    if (!team) return;

    this.pageTitle.set(`${team.teamCode} | Members`);
  });

  private readonly workspaceMembersQuery = injectQuery(() => ({
    ...this.userQuery.getWorkspaceMembers(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));

  // Workspace members not already on the team — candidates for the add popover.
  readonly eligibleMembers = computed<WorkspaceMember[]>(() => {
    const workspaceMembers = this.workspaceMembersQuery.data() ?? [];
    const memberIds = new Set((this.members() ?? []).map((m) => m.id));
    return workspaceMembers.filter((m) => !memberIds.has(m.id));
  });

  private readonly leadCount = computed(
    () => this.members()?.filter((member) => member.role === 'lead').length ?? 0,
  );

  readonly isPending = computed(() => this.membersQuery.isPending());
  protected readonly skeletonRows = [0, 1, 2, 3];
  protected readonly roleOptions: TeamRole[] = ['lead', 'member', 'reporter'];
  protected readonly roleLabels: Record<TeamRole, string> = {
    lead: 'Lead',
    member: 'Member',
    reporter: 'Reporter',
  };

  readonly search = signal('');

  readonly filteredMembers = computed(() => {
    const members = this.members();
    if (!members) return [];

    const search = this.search().trim().toLowerCase();
    if (search === '') return members;

    return members.filter(
      (member) =>
        this.memberName(member).toLowerCase().includes(search) ||
        member.email.toLowerCase().includes(search),
    );
  });

  readonly setRoleMutation = injectMutation(() => ({
    ...this.memberMutationService.setRole(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
  }));
  readonly removeMutation = injectMutation(() => ({
    ...this.memberMutationService.remove(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
  }));

  // A team must keep at least one lead: the sole lead can't be demoted or
  // removed (the backend enforces this too).
  isLastLead(member: TeamMember) {
    return member.role === 'lead' && this.leadCount() <= 1;
  }

  memberName(member: TeamMember) {
    return `${member.firstName} ${member.lastName}`.trim() || member.email;
  }

  changeRole(userId: string, role: TeamRole | null | undefined) {
    if (!role) return;
    this.setRoleMutation.mutate({ userId, role });
  }

  removeMember(userId: string) {
    this.removeMutation.mutate({ userId });
  }

  updateSearch(value: string) {
    this.search.set(value);
  }
}
