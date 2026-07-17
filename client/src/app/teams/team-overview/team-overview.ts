import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import {
  injectMutation,
  injectQuery,
} from '@tanstack/angular-query-experimental';
import { params, title } from '@signality/core';
import { NgIcon } from '@ng-icons/core';
import { lucideMinus } from '@ng-icons/lucide';
import { HlmProgressImports } from '@spartan-ng/helm/progress';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import {
  CurrentUserQuery,
  IssueQuery,
  PriorityLevelQuery,
  ProjectQuery,
  SprintQuery,
  SprintStatusQuery,
  StatusQuery,
  TeamQuery,
  UserQuery,
} from '../../libs/queries';
import { injectIssueRealtime, injectSprintRealtime } from '../../libs/realtime';
import { colorTextMapping, priorityLevelIconMapping } from '../../libs/utils';
import { TeamMutation } from '../../libs/mutations';
import {
  Issue,
  Sprint,
  SprintStatusType,
  StatusType,
  TeamMember,
  WorkspaceMember,
} from '../../libs/types';
import { UserAvatar } from '../../libs/ui/user-avatar/user-avatar';
import { AddTeamMemberPopover } from './add-team-member-popover/add-team-member-popover';
import { NewProjectPopover } from './new-project-popover/new-project-popover';
import { TeamNameInput } from './team-name-input/team-name-input';
import { TeamDescriptionInput } from './team-description-input/team-description-input';

type SprintBreakdown = { label: string; count: number; colorClass: string };

// Sentence case, deliberately — the design uppercases these but the app does not.
const STATUS_TYPE_LABELS: Record<StatusType, string> = {
  [StatusType.Backlog]: 'Backlog',
  [StatusType.InProgress]: 'In progress',
  [StatusType.Done]: 'Done',
  [StatusType.Cancelled]: 'Cancelled',
  [StatusType.Duplicate]: 'Duplicate',
};

const STATUS_TYPE_COLORS: Record<StatusType, string> = {
  [StatusType.Backlog]: 'bg-muted-foreground',
  [StatusType.InProgress]: 'bg-yellow-500',
  [StatusType.Done]: 'bg-violet-500',
  [StatusType.Cancelled]: 'bg-red-500',
  [StatusType.Duplicate]: 'bg-blue-500',
};

const STATUS_TYPE_ORDER: StatusType[] = [
  StatusType.Backlog,
  StatusType.InProgress,
  StatusType.Done,
  StatusType.Cancelled,
  StatusType.Duplicate,
];

@Component({
  selector: 'vel-team-overview',
  imports: [
    DatePipe,
    RouterLink,
    NgIcon,
    HlmProgressImports,
    HlmSkeletonImports,
    UserAvatar,
    TeamNameInput,
    TeamDescriptionInput,
    AddTeamMemberPopover,
    NewProjectPopover,
  ],
  templateUrl: './team-overview.html',
  styleUrl: './team-overview.css',
  host: {
    class: 'flex h-full flex-col overflow-y-auto',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TeamOverview {
  // Reads both caches: assigned-issue counts per member, and the active cycle.
  private readonly realtimeIssues = injectIssueRealtime();
  private readonly realtimeSprints = injectSprintRealtime();
  private readonly currentUserQuery = inject(CurrentUserQuery);
  private readonly teamQueryService = inject(TeamQuery);
  private readonly userQueryService = inject(UserQuery);
  private readonly issueQueryService = inject(IssueQuery);
  private readonly statusQueryService = inject(StatusQuery);
  private readonly sprintQueryService = inject(SprintQuery);
  private readonly sprintStatusQueryService = inject(SprintStatusQuery);
  private readonly projectQueryService = inject(ProjectQuery);
  private readonly priorityLevelQueryService = inject(PriorityLevelQuery);
  private readonly teamMutationService = inject(TeamMutation);

  private readonly noPriorityIcon = lucideMinus;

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

  private readonly meQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMe(),
  }));

  private readonly workspaceMembersQuery = injectQuery(() => ({
    ...this.userQueryService.getWorkspaceMembers(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));

  protected readonly canEdit = computed(() => {
    const meId = this.meQuery.data()?.id;
    if (!meId) return false;

    const isLeader = !!this.membersQuery
      .data()
      ?.find((member) => member.id === meId)?.isLeader;
    const isAdmin =
      this.workspaceMembersQuery.data()?.find((member) => member.id === meId)
        ?.role === 'admin';

    return isLeader || isAdmin;
  });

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

  private readonly statusesQuery = injectQuery(() => ({
    ...this.statusQueryService.getWorkspaceStatuses(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));

  private readonly sprintsQuery = injectQuery(() => ({
    ...this.sprintQueryService.getTeamSprints(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
    enabled: this.enabled(),
  }));

  private readonly sprintStatusesQuery = injectQuery(() => ({
    ...this.sprintStatusQueryService.getWorkspaceSprintStatuses(
      this.workspaceId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined,
  }));

  private readonly projectsQuery = injectQuery(() => ({
    ...this.projectQueryService.getTeamProjectsWithProgress(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
    enabled: this.enabled(),
  }));

  private readonly priorityLevelsQuery = injectQuery(() => ({
    ...this.priorityLevelQueryService.getWorkspacePriorityLevels(
      this.workspaceId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined,
  }));

  protected readonly projects = computed(() => this.projectsQuery.data() ?? []);
  protected readonly isPending = computed(() => this.teamQuery.isPending());

  private priorityLevel(priorityLevelId: string | null) {
    if (!priorityLevelId) return undefined;

    return this.priorityLevelsQuery
      .data()
      ?.find((priorityLevel) => priorityLevel.id === priorityLevelId);
  }

  protected priorityIcon(priorityLevelId: string | null) {
    const icon = this.priorityLevel(priorityLevelId)?.icon;
    if (!icon) return this.noPriorityIcon;

    return priorityLevelIconMapping[icon] ?? this.noPriorityIcon;
  }

  protected issueCountLabel(issueCount: number) {
    return `${issueCount} ${issueCount === 1 ? 'issue' : 'issues'}`;
  }

  protected priorityColorClass(priorityLevelId: string | null) {
    const color = this.priorityLevel(priorityLevelId)?.color;

    return colorTextMapping[color ?? 'gray'] ?? colorTextMapping['gray'];
  }

  private readonly pageTitle = title();
  private readonly syncPageTitle = effect(() => {
    const team = this.team();
    if (!team) return;

    this.pageTitle.set(`${team.teamCode} | Overview`);
  });

  // statusId -> StatusType, so issues can be bucketed by type.
  private readonly statusTypeById = computed(() => {
    const statuses = this.statusesQuery.data() ?? [];
    return new Map(statuses.map((s) => [s.id, s.statusType]));
  });

  protected readonly activeSprint = computed<Sprint | undefined>(() => {
    const sprints = this.sprintsQuery.data();
    const sprintStatuses = this.sprintStatusesQuery.data();
    if (!sprints || !sprintStatuses) return undefined;

    const activeStatusIds = new Set(
      sprintStatuses
        .filter((s) => s.sprintStatusType === SprintStatusType.Active)
        .map((s) => s.id),
    );

    return sprints.find(
      (sprint) =>
        sprint.sprintStatusId !== null &&
        activeStatusIds.has(sprint.sprintStatusId),
    );
  });

  private readonly activeSprintIssues = computed<Issue[]>(() => {
    const sprint = this.activeSprint();
    if (!sprint) return [];

    return (this.issuesQuery.data() ?? []).filter(
      (issue) => issue.sprintId === sprint.id,
    );
  });

  protected readonly sprintPoints = computed(() => {
    const statusTypes = this.statusTypeById();
    let total = 0;
    let completed = 0;

    for (const issue of this.activeSprintIssues()) {
      const points = issue.storyPoints ?? 0;
      total += points;
      if (statusTypes.get(issue.statusId) === StatusType.Done) {
        completed += points;
      }
    }

    return {
      total,
      completed,
      pct: total === 0 ? 0 : Math.round((completed / total) * 100),
    };
  });

  protected readonly sprintBreakdown = computed<SprintBreakdown[]>(() => {
    const statusTypes = this.statusTypeById();
    const counts = new Map<StatusType, number>();

    for (const issue of this.activeSprintIssues()) {
      const statusType = statusTypes.get(issue.statusId);
      if (statusType === undefined) continue;

      counts.set(statusType, (counts.get(statusType) ?? 0) + 1);
    }

    return STATUS_TYPE_ORDER.filter((type) => (counts.get(type) ?? 0) > 0).map(
      (type) => ({
        label: STATUS_TYPE_LABELS[type],
        count: counts.get(type) ?? 0,
        colorClass: STATUS_TYPE_COLORS[type],
      }),
    );
  });

  protected readonly daysLeft = computed(() => {
    const endDate = this.activeSprint()?.endDate;
    if (!endDate) return null;

    const end = new Date(endDate);
    const today = new Date();
    const days = Math.ceil(
      (end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
    );

    return days < 0 ? 0 : days;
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
