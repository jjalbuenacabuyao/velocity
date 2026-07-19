import { Component, computed, inject, input } from '@angular/core';
import { injectQuery } from '@tanstack/angular-query-experimental';
import {
  AccordionContent,
  AccordionGroup,
  AccordionPanel,
  AccordionTrigger,
} from '@angular/aria/accordion';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronRight, lucidePlus } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { DateTime } from 'luxon';
import {
  IssueQuery,
  PriorityLevelQuery,
  ProjectQuery,
  SprintQuery,
  StatusQuery,
  TagQuery,
  UserQuery,
} from '../../../libs/queries';
import { IssueFilter, Sprint } from '../../../libs/types';
import { injectTeamPermissions } from '../../../libs/permissions/team-permission';
import {
  buildSprintGroups,
  filterIssues,
  sortIssues,
} from '../../../libs/utils';
import { NewIssueDialog } from '../../../workspaces/new-issue-dialog/new-issue-dialog';
import { IssueRow } from '../../team-issues/issue-row/issue-row';
import { EditSprintDialog } from '../edit-sprint-dialog/edit-sprint-dialog';
import { DeleteSprintAlertDialog } from '../delete-sprint-alert-dialog/delete-sprint-alert-dialog';
import { SprintStatusCell } from '../sprint-status-cell/sprint-status-cell';
import {
  DEFAULT_SPRINT_VIEW_SETTINGS,
  SprintViewSettings,
} from '../team-sprints-view-settings/sprint-view-settings';
import { params } from '@signality/core';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';

@Component({
  selector: 'vel-sprint-group',
  imports: [
    AccordionGroup,
    AccordionTrigger,
    AccordionPanel,
    AccordionContent,
    NgIcon,
    HlmButtonImports,
    HlmSkeletonImports,
    IssueRow,
    NewIssueDialog,
    EditSprintDialog,
    DeleteSprintAlertDialog,
    SprintStatusCell,
    HlmTooltipImports,
  ],
  templateUrl: './sprint-group.html',
  styleUrl: './sprint-group.css',
  viewProviders: [provideIcons({ lucideChevronRight, lucidePlus })],
})
export class SprintGroup {
  readonly settings = input<SprintViewSettings>(DEFAULT_SPRINT_VIEW_SETTINGS);
  readonly search = input<string>('');
  readonly filters = input<IssueFilter[]>([]);

  private readonly statusQueryService = inject(StatusQuery);
  private readonly priorityLevelQueryService = inject(PriorityLevelQuery);
  private readonly userQueryService = inject(UserQuery);
  private readonly projectQueryService = inject(ProjectQuery);
  private readonly tagQueryService = inject(TagQuery);
  private readonly issueQueryService = inject(IssueQuery);
  private readonly sprintQueryService = inject(SprintQuery);

  private readonly permissions = injectTeamPermissions();
  protected readonly canManageSprints = this.permissions.canManageSprints;

  private readonly routeParams = params<{
    workspaceId: string;
    teamId: string;
  }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly teamId = computed(() => this.routeParams().teamId);

  readonly statusQuery = injectQuery(() => ({
    ...this.statusQueryService.getWorkspaceStatuses(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly statuses = this.statusQuery.data;

  readonly priorityLevelsQuery = injectQuery(() => ({
    ...this.priorityLevelQueryService.getWorkspacePriorityLevels(
      this.workspaceId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly priorityLevels = this.priorityLevelsQuery.data;

  readonly membersQuery = injectQuery(() => ({
    ...this.userQueryService.getWorkspaceMembers(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly members = this.membersQuery.data;

  readonly projectsQuery = injectQuery(() => ({
    ...this.projectQueryService.getTeamProjects(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined && this.teamId() !== undefined,
  }));
  readonly projects = this.projectsQuery.data;

  readonly tagsQuery = injectQuery(() => ({
    ...this.tagQueryService.getWorkspaceTags(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly tags = this.tagsQuery.data;

  readonly issueQuery = injectQuery(() => ({
    ...this.issueQueryService.getTeamIssues(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined && this.teamId() !== undefined,
  }));
  readonly teamIssues = this.issueQuery.data;

  readonly sprintQuery = injectQuery(() => ({
    ...this.sprintQueryService.getTeamSprints(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined && this.teamId() !== undefined,
  }));
  readonly sprints = this.sprintQuery.data;

  readonly sprintGroups = computed(() => {
    const teamIssues = this.teamIssues();
    const sprints = this.sprints();
    if (!teamIssues || !sprints) return [];

    const filtered = filterIssues(teamIssues, this.filters());
    const settings = this.settings();
    const refs = {
      statuses: this.statuses() ?? [],
      priorityLevels: this.priorityLevels() ?? [],
      members: this.members() ?? [],
      projects: this.projects() ?? [],
      tags: this.tags() ?? [],
    };
    const issues = sortIssues(
      filtered,
      settings.sortField,
      settings.sortDirection,
      refs,
    );

    return buildSprintGroups(
      issues,
      sprints,
      settings.subGrouping,
      refs,
      this.search(),
    );
  });

  readonly emptyStateMessage = computed(() =>
    (this.sprints() ?? []).length > 0
      ? 'No sprints match your search.'
      : 'No sprints yet. Create one to start planning.',
  );

  readonly isPending = computed(
    () =>
      this.issueQuery.isPending() ||
      this.sprintQuery.isPending() ||
      this.statusQuery.isPending() ||
      this.priorityLevelsQuery.isPending() ||
      this.membersQuery.isPending() ||
      this.projectsQuery.isPending() ||
      this.tagsQuery.isPending(),
  );

  protected readonly skeletonGroups = [0, 1, 2];
  protected readonly skeletonItemsPerGroup = [0, 1, 2];

  formatDateRange(sprint: Sprint) {
    const format = (date: string) =>
      DateTime.fromISO(date).toFormat('MMM d, yyyy');

    if (sprint.startDate && sprint.endDate) {
      return `${format(sprint.startDate)} – ${format(sprint.endDate)}`;
    }
    if (sprint.startDate) return `From ${format(sprint.startDate)}`;
    if (sprint.endDate) return `Until ${format(sprint.endDate)}`;

    return '';
  }
}
