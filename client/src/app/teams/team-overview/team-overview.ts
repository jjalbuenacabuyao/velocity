import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
} from '@angular/core';
import {
  injectMutation,
  injectQuery,
} from '@tanstack/angular-query-experimental';
import { params, title } from '@signality/core';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import {
  IssueQuery,
  TeamQuery,
  UserQuery,
} from '../../libs/queries';
import { injectIssueRealtime } from '../../libs/realtime';
import { TeamMutation, TeamMemberMutation } from '../../libs/mutations';
import { injectTeamPermissions } from '../../libs/permissions/team-permission';
import { TeamMember, TeamRole, WorkspaceMember } from '../../libs/types';
import { UserAvatar } from '../../libs/ui/user-avatar/user-avatar';
import { ActiveSprints } from './active-sprints/active-sprints';
import { TeamProjects } from './team-projects/team-projects';
import { AddTeamMemberPopover } from './add-team-member-popover/add-team-member-popover';
import { TeamNameInput } from './team-name-input/team-name-input';
import { TeamDescriptionInput } from './team-description-input/team-description-input';

@Component({
  selector: 'vel-team-overview',
  imports: [
    HlmSkeletonImports,
    UserAvatar,
    ActiveSprints,
    TeamProjects,
    TeamNameInput,
    TeamDescriptionInput,
    AddTeamMemberPopover,
  ],
  templateUrl: './team-overview.html',
  styleUrl: './team-overview.css',
  host: {
    class: 'flex h-full flex-col overflow-y-auto',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TeamOverview {
  // Reads the issue cache for per-member assigned-issue counts.
  private readonly realtimeIssues = injectIssueRealtime();
  private readonly teamQueryService = inject(TeamQuery);
  private readonly userQueryService = inject(UserQuery);
  private readonly issueQueryService = inject(IssueQuery);
  private readonly teamMutationService = inject(TeamMutation);
  private readonly teamMemberMutationService = inject(TeamMemberMutation);

  private readonly permissions = injectTeamPermissions();

  private readonly routeParams = params<{
    workspaceId: string;
    teamId: string;
  }>();
  protected readonly workspaceId = computed(
    () => this.routeParams().workspaceId,
  );
  protected readonly teamId = computed(() => this.routeParams().teamId);

  private readonly enabled = computed(
    () => this.workspaceId() !== undefined && this.teamId() !== undefined,
  );

  private readonly teamQuery = injectQuery(() => ({
    ...this.teamQueryService.getTeamById(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
    enabled: this.enabled(),
  }));
  protected readonly team = this.teamQuery.data;

  private readonly membersQuery = injectQuery(() => ({
    ...this.teamQueryService.getTeamMembers(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
    enabled: this.enabled(),
  }));

  private readonly workspaceMembersQuery = injectQuery(() => ({
    ...this.userQueryService.getWorkspaceMembers(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));

  protected readonly canEdit = this.permissions.canManageTeam;

  protected readonly roleLabels: Record<TeamRole, string> = {
    lead: 'Lead',
    member: 'Member',
    reporter: 'Reporter',
  };
  protected readonly roleValues: TeamRole[] = ['lead', 'member', 'reporter'];

  private readonly setRoleMutation = injectMutation(() =>
    this.teamMemberMutationService.setRole(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
  );

  protected changeRole(userId: string, role: TeamRole) {
    this.setRoleMutation.mutate({ userId, role });
  }

  // Workspace members not already on the team — candidates for the add popover.
  protected readonly eligibleMembers = computed<WorkspaceMember[]>(() => {
    const workspaceMembers = this.workspaceMembersQuery.data() ?? [];
    const memberIds = new Set(
      (this.membersQuery.data() ?? []).map((m) => m.id),
    );
    return workspaceMembers.filter((m) => !memberIds.has(m.id));
  });

  private readonly teamMutation = injectMutation(() =>
    this.teamMutationService.update(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
  );

  protected saveName(name: string) {
    this.teamMutation.mutate({ name });
  }

  protected saveDescription(description: string) {
    this.teamMutation.mutate({ description });
  }

  private readonly issuesQuery = injectQuery(() => ({
    ...this.issueQueryService.getTeamIssues(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
    enabled: this.enabled(),
  }));

  protected readonly isPending = computed(() => this.teamQuery.isPending());

  private readonly pageTitle = title();
  private readonly syncPageTitle = effect(() => {
    const team = this.team();
    if (!team) return;

    this.pageTitle.set(`${team.teamCode} | Overview`);
  });

  // Leader first, then alphabetical.
  protected readonly members = computed<TeamMember[]>(() => {
    const members = this.membersQuery.data() ?? [];

    return [...members].sort((a, b) => {
      if (a.isLeader !== b.isLeader) return a.isLeader ? -1 : 1;

      return `${a.firstName} ${a.lastName}`.localeCompare(
        `${b.firstName} ${b.lastName}`,
      );
    });
  });

  private readonly assignedCounts = computed(() => {
    const counts = new Map<string, number>();

    for (const issue of this.issuesQuery.data() ?? []) {
      if (!issue.assigneeId) continue;

      counts.set(issue.assigneeId, (counts.get(issue.assigneeId) ?? 0) + 1);
    }

    return counts;
  });

  protected assignedCount(memberId: string) {
    return this.assignedCounts().get(memberId) ?? 0;
  }
}
