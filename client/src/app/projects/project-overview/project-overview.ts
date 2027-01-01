import {
  Component,
  computed,
  ElementRef,
  inject,
  input,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { queryParams } from '@signality/core';
import { storage } from '@signality/core/browser/storage';
import { elementSize } from '@signality/core/elements';
import { injectMutation, injectQuery } from '@tanstack/angular-query';
import { NgIcon } from '@ng-icons/core';
import {
  lucideInbox,
  lucideLock,
  lucideMilestone,
  lucidePlus,
  lucideSlidersHorizontal,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmResizableImports } from '@spartan-ng/helm/resizable';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';
import {
  CurrentUserQuery,
  IssueQuery,
  MilestoneQuery,
  ProjectQuery,
  StatusQuery,
  UserQuery,
} from '@core/queries';
import { ProjectMutation } from '@core/mutations';
import {
  BreakpointService,
  colorTextMapping,
  compareOrder,
  statusIconMapping,
} from '@_shared/utils';
import {
  StatusType,
  UpdateProjectRequest,
  WorkspaceMember,
} from '@_shared/types';
import { EmptyState } from '@_shared/ui-widgets/empty-state/empty-state';
import { IssueListError } from '@_shared/ui-widgets/issue-list-error/issue-list-error';
import { UserAvatar } from '@_shared/ui-widgets/user-avatar/user-avatar';
import { NotFound } from '../../not-found/not-found';
import { NewIssueDialog } from '../../workspaces/new-issue-dialog/new-issue-dialog';
import { ProjectNameInput } from './project-name-input/project-name-input';
import { ProjectDescriptionInput } from './project-description-input/project-description-input';
import { MilestonePopover } from './milestone-popover/milestone-popover';
import { ProjectMilestones } from './project-milestones/project-milestones';
import {
  ProjectProgress,
  ProjectProperties,
} from './project-properties/project-properties';
import { ProjectUpdates } from './project-updates/project-updates';
import { injectPageTitle } from '@core/navigation/page-title';
import { ShortDatePipe } from '@_shared/pipes';

const TABS = ['updates', 'milestones', 'issues'] as const;

@Component({
  selector: 'vel-project-overview',
  imports: [
    EmptyState,
    HlmButtonImports,
    HlmResizableImports,
    HlmSheetImports,
    HlmSkeletonImports,
    HlmTabsImports,
    IssueListError,
    MilestonePopover,
    NewIssueDialog,
    NgIcon,
    NgTemplateOutlet,
    NotFound,
    ProjectDescriptionInput,
    ProjectMilestones,
    ProjectNameInput,
    ProjectProperties,
    ProjectUpdates,
    RouterLink,
    ShortDatePipe,
    UserAvatar,
  ],
  templateUrl: './project-overview.html',
  styleUrl: './project-overview.css',
  host: {
    class: 'block h-full',
  },
})
export class ProjectOverview {
  private readonly currentUserQuery = inject(CurrentUserQuery);
  private readonly projectQueryService = inject(ProjectQuery);
  private readonly issueQueryService = inject(IssueQuery);
  private readonly statusQueryService = inject(StatusQuery);
  private readonly userQueryService = inject(UserQuery);
  private readonly milestoneQueryService = inject(MilestoneQuery);
  private readonly projectMutationService = inject(ProjectMutation);

  private readonly router = inject(Router);
  protected readonly isMobile = inject(BreakpointService).isMobile;

  protected readonly milestoneIcon = lucideMilestone;
  protected readonly plusIcon = lucidePlus;
  protected readonly propertiesIcon = lucideSlidersHorizontal;
  protected readonly skeletonPropertyRows = [0, 1, 2, 3, 4];
  protected readonly skeletonIssueRows = [0, 1, 2];

  readonly workspaceId = input.required<string>();
  readonly projectId = input.required<string>();

  private readonly projectQuery = injectQuery(() => ({
    ...this.projectQueryService.getProjectById(
      this.workspaceId(),
      this.projectId(),
    ),
  }));
  protected readonly project = this.projectQuery.data;

  protected readonly issuesQuery = injectQuery(() => ({
    ...this.issueQueryService.getProjectIssues(
      this.workspaceId(),
      this.projectId(),
    ),
  }));

  protected readonly statusesQuery = injectQuery(() => ({
    ...this.statusQueryService.getWorkspaceStatuses(this.workspaceId()),
  }));

  private readonly milestonesQuery = injectQuery(() =>
    this.milestoneQueryService.getProjectMilestones(
      this.workspaceId(),
      this.projectId(),
    ),
  );
  protected readonly milestones = this.milestonesQuery.data;

  private readonly meQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMe(),
  }));

  private readonly workspaceMembersQuery = injectQuery(() => ({
    ...this.userQueryService.getWorkspaceMembers(this.workspaceId()),
  }));

  private readonly myTeamRolesQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMyTeamRoles(this.workspaceId()),
  }));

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

  protected readonly canEdit = computed(() => {
    if (this.isAdmin()) return true;

    const teamId = this.project()?.teamId;
    return !!teamId && this.myTeamRoles().get(teamId) === 'lead';
  });

  // The server leaves issues out of the counts below: a reporter gets their own,
  // and someone outside the team none.
  private readonly hasLimitedView = computed(
    () =>
      this.meQuery.isSuccess() &&
      this.workspaceMembersQuery.isSuccess() &&
      this.myTeamRolesQuery.isSuccess() &&
      !this.isAdmin(),
  );
  private readonly teamRole = computed(() =>
    this.myTeamRoles().get(this.project()?.teamId ?? ''),
  );
  protected readonly seesOwnIssuesOnly = computed(
    () => this.hasLimitedView() && this.teamRole() === 'reporter',
  );
  protected readonly isOutsideTeam = computed(
    () => this.hasLimitedView() && this.teamRole() === undefined,
  );

  protected readonly canCreateIssue = computed(
    () => this.isAdmin() || this.teamRole() !== undefined,
  );

  private readonly projectMutation = injectMutation(() =>
    this.projectMutationService.update(this.workspaceId(), this.projectId()),
  );

  protected updateProject(req: UpdateProjectRequest) {
    this.projectMutation.mutate(req);
  }

  protected readonly isPending = computed(() => this.projectQuery.isPending());

  private readonly statusTypeById = computed(() => {
    const statuses = this.statusesQuery.data() ?? [];
    return new Map(statuses.map((s) => [s.id, s.statusType]));
  });

  // Done-over-total, matching how the server computes donePercentage for a
  // TeamProject, so this number agrees with the one team overview shows.
  protected readonly progress = computed<ProjectProgress>(() => {
    const statusTypes = this.statusTypeById();
    const issues = this.issuesQuery.data() ?? [];
    const done = issues.filter(
      (issue) => statusTypes.get(issue.statusId) === StatusType.Done,
    ).length;

    return {
      doneIssueCount: done,
      issueCount: issues.length,
      donePercentage:
        issues.length === 0 ? 0 : Math.round((done / issues.length) * 100),
    };
  });

  /** The milestone whose issues are listed, or null for all of them. */
  protected readonly milestoneId = linkedSignal<string, string | null>({
    source: this.projectId,
    computation: () => null,
  });

  protected readonly milestone = computed(() =>
    this.milestones()?.find(({ id }) => id === this.milestoneId()),
  );

  private readonly shownIssues = computed(() => {
    const issues = this.issuesQuery.data() ?? [];
    const milestone = this.milestone();
    if (!milestone) return issues;

    return issues.filter((issue) => issue.milestoneId === milestone.id);
  });

  protected readonly statusGroups = computed(() => {
    const issues = this.shownIssues();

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

  protected readonly noIssues = computed(() => {
    const milestone = this.milestone();

    if (this.isOutsideTeam()) {
      return {
        icon: lucideLock,
        title: 'You can’t see these issues',
        description:
          'Only people in this project’s team can see its issues and progress.',
      };
    }
    if (this.seesOwnIssuesOnly()) {
      return {
        icon: lucideInbox,
        title: 'Nothing reported by you',
        description: `Issues you report in this ${milestone ? 'milestone' : 'project'} will show up here.`,
      };
    }
    if (milestone) {
      return {
        icon: lucideMilestone,
        title: 'No issues in this milestone yet',
        description:
          'Create one here, or pick this milestone in an issue’s properties.',
      };
    }

    return {
      icon: lucideInbox,
      title: 'No issues yet',
      description: 'Create an issue to start tracking the project’s work.',
    };
  });

  protected retryIssues() {
    this.issuesQuery.refetch();
    this.statusesQuery.refetch();
  }

  private readonly membersById = computed(() => {
    const members = this.workspaceMembersQuery.data() ?? [];
    return new Map(members.map((member) => [member.id, member]));
  });

  protected assignee(assigneeId: string | null): WorkspaceMember | undefined {
    if (!assigneeId) return undefined;

    return this.membersById().get(assigneeId);
  }

  // In the address, so that going back to the page opens the same one.
  private readonly urlParams = queryParams<{ tab?: string | string[] }>();
  protected readonly tab = computed(
    () => TABS.find((tab) => tab === this.urlParams().tab) ?? TABS[0],
  );

  protected openTab(tab: string) {
    this.router.navigate([], {
      queryParams: { tab: tab === TABS[0] ? null : tab },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected openMilestone(milestoneId: string) {
    this.milestoneId.set(milestoneId);
    this.openTab('issues');
  }

  protected readonly panelLayout = storage(
    'velocity:issue-panel-layout',
    [70, 30],
  );

  private static readonly SIDEBAR_MIN_PX = 300;
  private static readonly SIDEBAR_MAX_PX = 380;

  private readonly resizeGroup =
    viewChild<ElementRef<HTMLElement>>('resizeGroup');
  private readonly groupSize = elementSize(this.resizeGroup);

  protected readonly sidebarMinSize = computed(() =>
    this.pxToPct(ProjectOverview.SIDEBAR_MIN_PX, 25),
  );
  protected readonly sidebarMaxSize = computed(() =>
    this.pxToPct(ProjectOverview.SIDEBAR_MAX_PX, 40),
  );

  private pxToPct(px: number, fallback: number) {
    const width = this.groupSize().width;
    return width > 0 ? Math.min(100, (px / width) * 100) : fallback;
  }

  private readonly syncPageTitle = injectPageTitle(() => {
    const project = this.project();

    return project && `${project.name} | Overview`;
  });
}
