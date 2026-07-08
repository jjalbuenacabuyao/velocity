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
import {
  IssueQuery,
  PriorityLevelQuery,
  StatusQuery,
  UserQuery,
} from '../../../libs/queries';
import {
  Issue,
  IssueFilter,
  PriorityLevel,
  Status,
  User,
} from '../../../libs/types';
import { filterIssues } from '../../../libs/utils';
import { NewIssueDialog } from '../../../workspaces/new-issue-dialog/new-issue-dialog';
import { IssueRow } from '../issue-row/issue-row';
import {
  DEFAULT_ISSUE_VIEW_SETTINGS,
  IssueGroupingOptionValue,
  IssueViewSettings,
} from '../team-issues-view-settings/issue-view-settings';
import { params } from '@signality/core';

type IssueGroupItem = {
  id: string;
  label: string;
  grouping: IssueGroupingOptionValue;
  issues: Issue[];
  children: IssueGroupItem[];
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

@Component({
  selector: 'vel-issue-group',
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
  ],
  templateUrl: './issue-group.html',
  styleUrl: './issue-group.css',
  viewProviders: [provideIcons({ lucideChevronRight, lucidePlus })],
})
export class IssueGroup {
  readonly settings = input<IssueViewSettings>(DEFAULT_ISSUE_VIEW_SETTINGS);
  readonly search = input<string>('');
  readonly filters = input<IssueFilter[]>([]);
  readonly issues = input<Issue[] | undefined>(undefined);

  private readonly statusQueryService = inject(StatusQuery);
  private readonly priorityLevelQueryService = inject(PriorityLevelQuery);
  private readonly userQueryService = inject(UserQuery);
  private readonly issueQueryService = inject(IssueQuery);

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
    enabled:
      this.issues() === undefined &&
      this.workspaceId() !== undefined &&
      this.teamId() !== undefined,
  }));
  readonly teamIssues = this.issueQuery.data;
  readonly sourceIssues = computed(() => this.issues() ?? this.teamIssues());

  readonly issueGroups = computed(() => {
    const teamIssues = this.sourceIssues();
    if (!teamIssues) return [];

    const rawIssues = filterIssues(teamIssues, this.filters());

    const searchTerm = this.search().trim().toLowerCase();
    const issues =
      searchTerm === ''
        ? rawIssues
        : rawIssues.filter(
            (issue) =>
              issue.title.toLowerCase().includes(searchTerm) ||
              issue.issueKey.toLowerCase().includes(searchTerm),
          );

    const grouping = this.settings().grouping;
    if (grouping === 'none') {
      if (issues.length === 0) return [];

      return [
        {
          id: 'all',
          label: 'Issues',
          grouping,
          issues,
          children: [],
          defaultStatusId: null,
          defaultPriorityLevelId: null,
          defaultAssigneeId: null,
        },
      ];
    }

    const groups = this.groupIssues(issues, grouping);
    const subGrouping = this.settings().subGrouping;

    if (subGrouping === 'none' || subGrouping === grouping) return groups;

    return groups.map((group) => ({
      ...group,
      children: this.groupIssues(group.issues, subGrouping),
    }));
  });

  readonly isPending = computed(
    () =>
      (this.issues() === undefined && this.issueQuery.isPending()) ||
      this.statusQuery.isPending() ||
      this.priorityLevelsQuery.isPending() ||
      this.membersQuery.isPending(),
  );

  protected readonly skeletonGroups = [0, 1, 2];
  protected readonly skeletonItemsPerGroup = [0, 1, 2];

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
        children: [],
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
