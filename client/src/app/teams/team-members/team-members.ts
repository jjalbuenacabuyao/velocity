import { Component, computed, inject, signal } from '@angular/core';
import { injectMutation, injectQuery } from '@tanstack/angular-query-experimental';
import { params } from '@signality/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideSearch, lucideTrash, lucideUsers } from '@ng-icons/lucide';
import { EmptyState } from '../../libs/ui/empty-state/empty-state';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmAlertDialogImports } from '@spartan-ng/helm/alert-dialog';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { CurrentUserQuery, TeamQuery, UserQuery } from '../../libs/queries';
import { TeamMemberMutation } from '../../libs/mutations';
import { UserAvatar } from '../../libs/ui/user-avatar/user-avatar';
import { TeamMember } from '../../libs/types';
import { AddTeamMemberDialog } from './add-team-member-dialog/add-team-member-dialog';

@Component({
  selector: 'vel-team-members',
  imports: [
    HlmTableImports,
    HlmSkeletonImports,
    HlmButtonImports,
    HlmAlertDialogImports,
    HlmIconImports,
    HlmInputGroupImports,
    NgIcon,
    UserAvatar,
    AddTeamMemberDialog,
    EmptyState,
  ],
  templateUrl: './team-members.html',
  styleUrl: './team-members.css',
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
  private readonly currentUserQuery = inject(CurrentUserQuery);
  private readonly teamMemberMutationService = inject(TeamMemberMutation);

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

  readonly meQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMe(),
  }));
  readonly me = this.meQuery.data;

  readonly workspaceMembersQuery = injectQuery(() => ({
    ...this.userQuery.getWorkspaceMembers(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly workspaceMembers = this.workspaceMembersQuery.data;

  // The team leader or a workspace admin may manage the team's members.
  readonly isManager = computed(() => {
    const meId = this.me()?.id;
    if (!meId) return false;

    if (this.members()?.find((member) => member.id === meId)?.isLeader) {
      return true;
    }

    return (
      this.workspaceMembers()?.find((member) => member.id === meId)?.role ===
      'admin'
    );
  });

  // Workspace members not already on the team — the add-member candidates.
  readonly eligibleMembers = computed(() => {
    const workspaceMembers = this.workspaceMembers() ?? [];
    const memberIds = new Set((this.members() ?? []).map((m) => m.id));
    return workspaceMembers.filter((m) => !memberIds.has(m.id));
  });

  readonly isPending = computed(() => this.membersQuery.isPending());
  protected readonly skeletonRows = [0, 1, 2, 3];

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

  readonly removeMutation = injectMutation(() => ({
    ...this.teamMemberMutationService.remove(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
  }));
  readonly setLeaderMutation = injectMutation(() => ({
    ...this.teamMemberMutationService.setLeader(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
  }));

  memberName(member: TeamMember) {
    return `${member.firstName} ${member.lastName}`.trim() || member.email;
  }

  makeLeader(userId: string) {
    this.setLeaderMutation.mutate({ userId });
  }

  removeMember(userId: string) {
    this.removeMutation.mutate({ userId });
  }

  updateSearch(value: string) {
    this.search.set(value);
  }
}
