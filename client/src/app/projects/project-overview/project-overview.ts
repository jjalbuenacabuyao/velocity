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
  StatusQuery,
  UserQuery,
} from '@core/queries';
import { ProjectMutation } from '@core/mutations';
import {
  colorTextMapping,
  compareOrder,
  priorityLevelIconMapping,
  statusIconMapping,
} from '@_shared/utils';
import { StatusType, WorkspaceMember } from '@_shared/types';
import { UserAvatar } from '@_shared/ui-widgets/user-avatar/user-avatar';
import { PriorityLevelSelection } from '@_shared/ui-widgets/priority-level-selection/priority-level-selection';
import { DateSelection } from '@_shared/ui-widgets/date-selection/date-selection';
import { NotFound } from '../../not-found/not-found';
import { ProjectNameInput } from './project-name-input/project-name-input';
import { ProjectDescriptionInput } from './project-description-input/project-description-input';

@Component({
  selector: 'vel-project-overview',
  imports: [
    DatePipe,
    RouterLink,
    NgIcon,
    HlmProgressImports,
    HlmSkeletonImports,
    UserAvatar,
    PriorityLevelSelection,
    DateSelection,
    NotFound,
    ProjectNameInput,
    ProjectDescriptionInput,
  ],
  templateUrl: './project-overview.html',
  styleUrl: './project-overview.css',
  host: {
    class: 'flex h-full flex-col overflow-y-auto',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectOverview {
  private readonly currentUserQuery = inject(CurrentUserQuery);
  private readonly projectQueryService = inject(ProjectQuery);
  private readonly issueQueryService = inject(IssueQuery);
  private readonly statusQueryService = inject(StatusQuery);
  private readonly userQueryService = inject(UserQuery);
  private readonly priorityLevelQueryService = inject(PriorityLevelQuery);
  private readonly projectMutationService = inject(ProjectMutation);

  private readonly noPriorityIcon = lucideMinus;

  private readonly routeParams = params<{
    workspaceId: string;
    projectId: string;
  }>();
  protected readonly workspaceId = computed(
    () => this.routeParams().workspaceId,
  );
  protected readonly projectId = computed(() => this.routeParams().projectId);

  private readonly enabled = computed(
    () => this.workspaceId() !== undefined && this.projectId() !== undefined,
  );

  private readonly projectQuery = injectQuery(() => ({
    ...this.projectQueryService.getProjectById(
      this.workspaceId() ?? '',
      this.projectId() ?? '',
    ),
    enabled: this.enabled(),
  }));
  protected readonly project = this.projectQuery.data;

  private readonly issuesQuery = injectQuery(() => ({
    ...this.issueQueryService.getProjectIssues(
      this.workspaceId() ?? '',
      this.projectId() ?? '',
    ),
    enabled: this.enabled(),
  }));

  private readonly statusesQuery = injectQuery(() => ({
    ...this.statusQueryService.getWorkspaceStatuses(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));

  private readonly priorityLevelsQuery = injectQuery(() => ({
    ...this.priorityLevelQueryService.getWorkspacePriorityLevels(
      this.workspaceId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined,
  }));

  private readonly meQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMe(),
  }));

  private readonly workspaceMembersQuery = injectQuery(() => ({
    ...this.userQueryService.getWorkspaceMembers(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));

  private readonly myTeamRolesQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMyTeamRoles(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));

  // teamId -> my role, so we can tell which of the project's teams I lead.
  private readonly myTeamRoles = computed(() => {
    const roles = this.myTeamRolesQuery.data() ?? [];
    return new Map(roles.map((r) => [r.teamId, r.role]));
  });

  private readonly isAdmin = computed(() => {
    const meId = this.meQuery.data()?.id;
    if (!meId) return false;

    return (
      this.workspaceMembersQuery.data()?.find((member) => member.id === meId)
        ?.role === 'admin'
    );
  });

  // PATCH /projects/:projectId now accepts a workspace admin OR a lead of one of
  // the project's teams, so the editors follow the same rule.
  protected readonly canEdit = computed(() => {
    if (this.isAdmin()) return true;

    const teamId = this.project()?.teamId;
    return !!teamId && this.myTeamRoles().get(teamId) === 'lead';
  });

  private readonly projectMutation = injectMutation(() =>
    this.projectMutationService.update(
      this.workspaceId() ?? '',
      this.projectId() ?? '',
    ),
  );

  protected saveName(name: string) {
    this.projectMutation.mutate({ name });
  }

  protected saveDescription(description: string) {
    this.projectMutation.mutate({ description });
  }

  protected savePriorityLevel(priorityLevelId: string | null) {
    this.projectMutation.mutate({ priorityLevelId });
  }

  protected saveStartDate(startDate: string | null) {
    this.projectMutation.mutate({ startDate });
  }

  protected saveDueDate(dueDate: string | null) {
    this.projectMutation.mutate({ dueDate });
  }

  protected readonly isPending = computed(() => this.projectQuery.isPending());
  protected readonly team = computed(() => this.project()?.team ?? null);

  // statusId -> StatusType, so issues can be bucketed by type.
  private readonly statusTypeById = computed(() => {
    const statuses = this.statusesQuery.data() ?? [];
    return new Map(statuses.map((s) => [s.id, s.statusType]));
  });

  // Done-over-total, matching how the server computes donePercentage for a
  // TeamProject, so this number agrees with the one team overview shows.
  protected readonly progress = computed(() => {
    const statusTypes = this.statusTypeById();
    const issues = this.issuesQuery.data() ?? [];
    const done = issues.filter(
      (issue) => statusTypes.get(issue.statusId) === StatusType.Done,
    ).length;

    return {
      done,
      total: issues.length,
      pct: issues.length === 0 ? 0 : Math.round((done / issues.length) * 100),
    };
  });

  // Statuses in their configured order, each with its issues; empty ones dropped.
  protected readonly statusGroups = computed(() => {
    const issues = this.issuesQuery.data() ?? [];

    return [...(this.statusesQuery.data() ?? [])]
      .sort((a, b) => compareOrder(a.order, b.order))
      .map((status) => ({
        status,
        icon: statusIconMapping[status.statusType],
        colorClass: colorTextMapping[status.color] ?? colorTextMapping['gray'],
        issues: issues.filter((issue) => issue.statusId === status.id),
      }))
      .filter((group) => group.issues.length > 0);
  });

  private readonly membersById = computed(() => {
    const members = this.workspaceMembersQuery.data() ?? [];
    return new Map(members.map((member) => [member.id, member]));
  });

  protected assignee(assigneeId: string | null): WorkspaceMember | undefined {
    if (!assigneeId) return undefined;

    return this.membersById().get(assigneeId);
  }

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

  protected priorityColorClass(priorityLevelId: string | null) {
    const color = this.priorityLevel(priorityLevelId)?.color;

    return colorTextMapping[color ?? 'gray'] ?? colorTextMapping['gray'];
  }

  protected priorityLabel(priorityLevelId: string | null) {
    return this.priorityLevel(priorityLevelId)?.name ?? 'No priority';
  }

  protected issueCountLabel(issueCount: number) {
    return `${issueCount} ${issueCount === 1 ? 'issue' : 'issues'}`;
  }

  private readonly pageTitle = title();
  private readonly syncPageTitle = effect(() => {
    const project = this.project();
    if (!project) return;

    this.pageTitle.set(`${project.name} | Overview`);
  });
}
