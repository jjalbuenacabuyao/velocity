import { Issue, PriorityLevel, Status, User } from '../types';
import { IssueGroupingOptionValue } from '../../teams/team-issues/team-issues-view-settings/issue-view-settings';
import { compareOrder } from './order-generation';

export type IssueGroupNode = {
  id: string;
  label: string;
  grouping: IssueGroupingOptionValue;
  issues: Issue[];
  children: IssueGroupNode[];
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

export type IssueGroupingRefs = {
  statuses: Status[];
  priorityLevels: PriorityLevel[];
  members: User[];
};

/**
 * Group (and optionally sub-group) issues by status/priority/assignee. Pure —
 * the same algorithm the list view uses, so the list and table views stay
 * consistent. `grouping === 'none'` returns an empty array (render flat).
 */
export function buildIssueGroups(
  issues: Issue[],
  grouping: IssueGroupingOptionValue,
  subGrouping: IssueGroupingOptionValue,
  refs: IssueGroupingRefs,
): IssueGroupNode[] {
  if (grouping === 'none') return [];

  const groups = groupIssues(issues, grouping, refs);

  if (subGrouping === 'none' || subGrouping === grouping) return groups;

  return groups.map((group) => ({
    ...group,
    children: groupIssues(group.issues, subGrouping, refs),
  }));
}

function groupIssues(
  issues: Issue[],
  grouping: IssueGroupingOptionValue,
  refs: IssueGroupingRefs,
): IssueGroupNode[] {
  const groupOptions = getGroupOptions(issues, grouping, refs);
  const groupedIssues = groupOptions.reduce<Record<string, Issue[]>>(
    (groups, option) => {
      groups[option.id] = [];
      return groups;
    },
    {},
  );

  for (const issue of issues) {
    const key = getIssueGroupKey(issue, grouping);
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

function getGroupOptions(
  issues: Issue[],
  grouping: IssueGroupingOptionValue,
  refs: IssueGroupingRefs,
): GroupOption[] {
  switch (grouping) {
    case 'status':
      return getStatusOptions(refs.statuses);
    case 'priority':
      return getPriorityOptions(issues, refs.priorityLevels);
    case 'assignee':
      return getAssigneeOptions(issues, refs.members);
    case 'none':
      return [];
  }
}

function getStatusOptions(statuses: Status[]): GroupOption[] {
  // Order by status category (Backlog, In Progress, Done, Cancelled, Duplicate)
  // first, then by `order` within a category.
  return [...statuses]
    .sort(
      (a, b) => a.statusType - b.statusType || compareOrder(a.order, b.order),
    )
    .map((status) => ({
      id: status.id,
      label: status.name,
      defaultStatusId: status.id,
      defaultPriorityLevelId: null,
      defaultAssigneeId: null,
    }));
}

function getPriorityOptions(
  issues: Issue[],
  priorityLevels: PriorityLevel[],
): GroupOption[] {
  const options: GroupOption[] = priorityLevels.map((priorityLevel) => ({
    id: priorityLevel.id,
    label: priorityLevel.name,
    defaultStatusId: null,
    defaultPriorityLevelId: priorityLevel.id,
    defaultAssigneeId: null,
  }));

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

function getAssigneeOptions(issues: Issue[], members: User[]): GroupOption[] {
  const assigneeIds = new Set(
    issues.map((issue) => issue.assigneeId).filter((id) => id !== null),
  );
  const options: GroupOption[] = members
    .filter((member) => assigneeIds.has(member.id))
    .map((member) => ({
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

function getIssueGroupKey(issue: Issue, grouping: IssueGroupingOptionValue) {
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
