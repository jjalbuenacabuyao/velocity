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
  SprintQuery,
  StatusQuery,
  UserQuery,
} from '../../../libs/queries';
import {
  Issue,
  IssueFilter,
  PriorityLevel,
  Sprint,
  Status,
  User,
} from '../../../libs/types';
import { filterIssues } from '../../../libs/utils';
import { NewIssueDialog } from '../../../workspaces/new-issue-dialog/new-issue-dialog';
import { IssueRow } from '../../team-issues/issue-row/issue-row';
import { IssueGroupingOptionValue } from '../../team-issues/team-issues-view-settings/issue-view-settings';
import { EditSprintDialog } from '../edit-sprint-dialog/edit-sprint-dialog';
import { DeleteSprintAlertDialog } from '../delete-sprint-alert-dialog/delete-sprint-alert-dialog';
import {
  DEFAULT_SPRINT_VIEW_SETTINGS,
  SprintViewSettings,
} from '../team-sprints-view-settings/sprint-view-settings';
import { params } from '@signality/core';

const NO_SPRINT_GROUP_ID = 'sprint:none';

type IssueGroupItem = {
  id: string;
  label: string;
  grouping: IssueGroupingOptionValue;
  issues: Issue[];
  defaultStatusId: string | null;
  defaultPriorityLevelId: string | null;
  defaultAssigneeId: string | null;
};

type GroupOption = {
  id: string;
  label: string;
  defaultStatusId: string | null;
  defaultPriorityLevelId: string | null;
  defaultAssigneeId: string | null;
};

type SprintGroupItem = {
  id: string;
  label: string;
  sprint: Sprint | null;
  issues: Issue[];
  children: IssueGroupItem[];
  defaultSprintId: string | null;
};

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
  private readonly issueQueryService = inject(IssueQuery);
  private readonly sprintQueryService = inject(SprintQuery);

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

  readonly issueQuery = injectQuery(() => ({
    ...this.issueQueryService.getTeamIssues(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined && this.teamId() !== undefined,
  }));
  readonly teamIssues = this.issueQuery.data;

  readonly sprintQuery = injectQuery(() => ({
    ...this.sprintQueryService.getWorkspaceSprints(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly sprints = this.sprintQuery.data;

  readonly sprintGroups = computed<SprintGroupItem[]>(() => {
    const teamIssues = this.teamIssues();
    const sprints = this.sprints();
    if (!teamIssues || !sprints) return [];

    const issues = filterIssues(teamIssues, this.filters());

    const orderedSprints = this.sortSprints(sprints);
    const sprintIds = new Set(orderedSprints.map((sprint) => sprint.id));

    const groupedIssues: Record<string, Issue[]> = {
      [NO_SPRINT_GROUP_ID]: [],
    };
    for (const sprint of orderedSprints) {
      groupedIssues[sprint.id] = [];
    }

    for (const issue of issues) {
      const key =
        issue.sprintId !== null && sprintIds.has(issue.sprintId)
          ? issue.sprintId
          : NO_SPRINT_GROUP_ID;
      groupedIssues[key].push(issue);
    }

    const groups: SprintGroupItem[] = orderedSprints.map((sprint) => ({
      id: sprint.id,
      label: sprint.title,
      sprint,
      issues: groupedIssues[sprint.id],
      children: [],
      defaultSprintId: sprint.id,
    }));

    if (groupedIssues[NO_SPRINT_GROUP_ID].length > 0) {
      groups.push({
        id: NO_SPRINT_GROUP_ID,
        label: 'No sprint',
        sprint: null,
        issues: groupedIssues[NO_SPRINT_GROUP_ID],
        children: [],
        defaultSprintId: null,
      });
    }

    const searchTerm = this.search().trim().toLowerCase();
    const filteredGroups =
      searchTerm === ''
        ? groups
        : groups.filter((group) =>
            group.label.toLowerCase().includes(searchTerm),
          );

    const subGrouping = this.settings().subGrouping;
    if (subGrouping === 'none') return filteredGroups;

    return filteredGroups.map((group) => ({
      ...group,
      children: this.groupIssues(group.issues, subGrouping),
    }));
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
      this.membersQuery.isPending(),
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

  private sortSprints(sprints: Sprint[]) {
    return [...sprints].sort((a, b) => {
      if (a.startDate !== null && b.startDate !== null) {
        const diff =
          DateTime.fromISO(a.startDate).toMillis() -
          DateTime.fromISO(b.startDate).toMillis();
        if (diff !== 0) return diff;
      } else if (a.startDate !== null) {
        return -1;
      } else if (b.startDate !== null) {
        return 1;
      }

      return (
        DateTime.fromISO(a.createdAt).toMillis() -
        DateTime.fromISO(b.createdAt).toMillis()
      );
    });
  }

  private groupIssues(
    issues: Issue[],
    grouping: IssueGroupingOptionValue,
  ): IssueGroupItem[] {
    const groupOptions = this.getGroupOptions(issues, grouping);
    const groupedIssues = groupOptions.reduce<Record<string, Issue[]>>(
      (groups, option) => {
        groups[option.id] = [];
        return groups;
      },
      {},
    );

    for (const issue of issues) {
      const key = this.getIssueGroupKey(issue, grouping);
      groupedIssues[key] ??= [];
      groupedIssues[key].push(issue);
    }

    return groupOptions
      .map((option) => ({
        id: option.id,
        label: option.label,
        grouping,
        issues: groupedIssues[option.id] ?? [],
        defaultStatusId: option.defaultStatusId,
        defaultPriorityLevelId: option.defaultPriorityLevelId,
        defaultAssigneeId: option.defaultAssigneeId,
      }))
      .filter((group) => group.issues.length > 0);
  }

  private getGroupOptions(
    issues: Issue[],
    grouping: IssueGroupingOptionValue,
  ): GroupOption[] {
    switch (grouping) {
      case 'status':
        return this.getStatusOptions();
      case 'priority':
        return this.getPriorityOptions(issues);
      case 'assignee':
        return this.getAssigneeOptions(issues);
      case 'none':
        return [];
    }
  }

  private getStatusOptions(): GroupOption[] {
    return (this.statuses() ?? []).map((status: Status) => ({
      id: status.id,
      label: status.name,
      defaultStatusId: status.id,
      defaultPriorityLevelId: null,
      defaultAssigneeId: null,
    }));
  }

  private getPriorityOptions(issues: Issue[]): GroupOption[] {
    const options: GroupOption[] = (this.priorityLevels() ?? []).map(
      (priorityLevel: PriorityLevel) => ({
        id: priorityLevel.id,
        label: priorityLevel.name,
        defaultStatusId: null,
        defaultPriorityLevelId: priorityLevel.id,
        defaultAssigneeId: null,
      }),
    );

    if (issues.some((issue) => issue.priorityLevelId === null)) {
      options.push({
        id: 'priority:none',
        label: 'No priority',
        defaultStatusId: null,
        defaultPriorityLevelId: null,
        defaultAssigneeId: null,
      });
    }

    return options;
  }

  private getAssigneeOptions(issues: Issue[]): GroupOption[] {
    const assigneeIds = new Set(
      issues.map((issue) => issue.assigneeId).filter((id) => id !== null),
    );
    const members = this.members() ?? [];
    const options: GroupOption[] = members
      .filter((member: User) => assigneeIds.has(member.id))
      .map((member: User) => ({
        id: member.id,
        label: `${member.firstName} ${member.lastName}`.trim() || member.email,
        defaultStatusId: null,
        defaultPriorityLevelId: null,
        defaultAssigneeId: member.id,
      }));

    if (issues.some((issue) => issue.assigneeId === null)) {
      options.push({
        id: 'assignee:none',
        label: 'Unassigned',
        defaultStatusId: null,
        defaultPriorityLevelId: null,
        defaultAssigneeId: null,
      });
    }

    return options;
  }

  private getIssueGroupKey(issue: Issue, grouping: IssueGroupingOptionValue) {
    switch (grouping) {
      case 'status':
        return issue.statusId;
      case 'priority':
        return issue.priorityLevelId ?? 'priority:none';
      case 'assignee':
        return issue.assigneeId ?? 'assignee:none';
      case 'none':
        return 'all';
    }
  }
}
