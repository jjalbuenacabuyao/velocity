import {
  Issue,
  IssueFilterField,
  PriorityLevel,
  Project,
  Sprint,
  Status,
  Tag,
  UpdateIssueRequest,
  User,
} from '@_shared/types';
import { IssueGroupingOptionValue } from '../../teams/team-issues/team-issues-view-settings/issue-view-settings';
import { compareOrder } from './order-generation';
import { DATE_BUCKETS, dateBucketKey } from './issue-date-filter';

export type IssueGroupNode = {
  id: string;
  label: string;
  grouping: IssueGroupingOptionValue;
  issues: Issue[];
  children: IssueGroupNode[];
  defaultStatusId: string | null;
  defaultPriorityLevelId: string | null;
  defaultAssigneeId: string | null;
  defaultProjectId: string | null;
  defaultSprintId: string | null;
};

export type GroupOption = {
  id: string;
  label: string;
  defaultStatusId: string | null;
  defaultPriorityLevelId: string | null;
  defaultAssigneeId: string | null;
  defaultProjectId: string | null;
  defaultSprintId: string | null;
  // Only populated by getGroupOptionsFromCounts (the server-summary-driven
  // path); undefined for the in-memory getGroupOptions path.
  count?: number;
};

export type IssueGroupingRefs = {
  statuses: Status[];
  priorityLevels: PriorityLevel[];
  members: User[];
  // Optional: only needed when grouping by the corresponding field, so existing
  // consumers (sprint views, sprint planning) don't have to thread them.
  projects?: Project[];
  sprints?: Sprint[];
  tags?: Tag[];
};

const EMPTY_DEFAULTS = {
  defaultStatusId: null,
  defaultPriorityLevelId: null,
  defaultAssigneeId: null,
  defaultProjectId: null,
  defaultSprintId: null,
} as const;

/**
 * Group (and optionally sub-group) issues by the selected field. Pure — the same
 * algorithm the list/table/board views use, so they stay consistent.
 * `grouping === 'none'` returns an empty array (render flat). `keepEmpty` keeps
 * groups with no issues (the board shows every column even when empty).
 */
export function buildIssueGroups(
  issues: Issue[],
  grouping: IssueGroupingOptionValue,
  subGrouping: IssueGroupingOptionValue,
  refs: IssueGroupingRefs,
  keepEmpty = false,
): IssueGroupNode[] {
  if (grouping === 'none') return [];

  const groups = groupIssues(issues, grouping, refs, keepEmpty);

  if (subGrouping === 'none' || subGrouping === grouping) return groups;

  return groups.map((group) => ({
    ...group,
    children: groupIssues(group.issues, subGrouping, refs, keepEmpty),
  }));
}

export function groupIssues(
  issues: Issue[],
  grouping: IssueGroupingOptionValue,
  refs: IssueGroupingRefs,
  keepEmpty = false,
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
    // Multi-key: e.g. tag grouping places an issue under each of its tags.
    for (const key of getIssueGroupKeys(issue, grouping)) {
      groupedIssues[key] ??= [];
      groupedIssues[key].push(issue);
    }
  }

  const nodes = groupOptions.map((option) => ({
    id: option.id,
    label: option.label,
    grouping,
    issues: groupedIssues[option.id] ?? [],
    children: [],
    defaultStatusId: option.defaultStatusId,
    defaultPriorityLevelId: option.defaultPriorityLevelId,
    defaultAssigneeId: option.defaultAssigneeId,
    defaultProjectId: option.defaultProjectId,
    defaultSprintId: option.defaultSprintId,
  }));

  return keepEmpty ? nodes : nodes.filter((group) => group.issues.length > 0);
}

/**
 * The issue-field update applied when a card is dropped into a (leaf) group from
 * another group — e.g. dropping into the "Done" column sets `statusId`. Tag/date
 * groupings are not drag-to-set (return `{}`).
 */
export function groupingFieldUpdates(
  grouping: IssueGroupingOptionValue,
  node: Pick<
    IssueGroupNode,
    | 'defaultStatusId'
    | 'defaultPriorityLevelId'
    | 'defaultAssigneeId'
    | 'defaultProjectId'
    | 'defaultSprintId'
  >,
): Partial<UpdateIssueRequest> {
  switch (grouping) {
    case 'status':
      return node.defaultStatusId ? { statusId: node.defaultStatusId } : {};
    case 'priority':
      return { priorityLevelId: node.defaultPriorityLevelId };
    case 'assignee':
      return { assigneeId: node.defaultAssigneeId };
    case 'project':
      return { projectId: node.defaultProjectId };
    case 'sprint':
      return { sprintId: node.defaultSprintId };
    case 'tag':
    case 'dueDate':
    case 'startDate':
    case 'none':
      return {};
  }
}

export function getGroupOptions(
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
    case 'project':
      return getProjectOptions(issues, refs.projects ?? []);
    case 'sprint':
      return getSprintOptions(issues, refs.sprints ?? []);
    case 'tag':
      return getTagOptions(issues, refs.tags ?? []);
    case 'dueDate':
    case 'startDate':
      return getDateOptions();
    case 'none':
      return [];
  }
}

export function getIssueGroupKeys(
  issue: Issue,
  grouping: IssueGroupingOptionValue,
): string[] {
  switch (grouping) {
    case 'status':
      return [issue.statusId];
    case 'priority':
      return [issue.priorityLevelId ?? 'priority:none'];
    case 'assignee':
      return [issue.assigneeId ?? 'assignee:none'];
    case 'project':
      return [issue.projectId ?? 'project:none'];
    case 'sprint':
      return [issue.sprintId ?? 'sprint:none'];
    case 'tag':
      return issue.tagIds.length > 0
        ? issue.tagIds.map((id) => `tag:${id}`)
        : ['tag:none'];
    case 'dueDate':
      return [dateBucketKey(issue.dueDate)];
    case 'startDate':
      return [dateBucketKey(issue.startDate)];
    case 'none':
      return ['all'];
  }
}

// Maps a grouping value to the filter field of the same name — every grouping
// except `none` has an identically-named, identically-valued filter field, so
// a selected group bucket can be turned directly into a filter predicate (see
// withGroupFilter) with no translation table.
export function groupingToFilterField(
  grouping: IssueGroupingOptionValue,
): IssueFilterField | null {
  return grouping === 'none' ? null : grouping;
}

/**
 * Server-summary-driven counterpart of getGroupOptions: builds the ordered
 * group headers (with counts) from a `{groupKey: count}` map returned by the
 * `/issues/summary` endpoint, instead of scanning an in-memory issue array.
 * Group ids match the server's group-key convention exactly (bare uuid or the
 * literal 'none' for fk fields; the `date:*` bucket ids for date fields), so
 * `option.id` can be passed straight to withGroupFilter without translation.
 *
 * `keepEmpty` shows every reference-backed option (and the 'none' bucket)
 * regardless of count — the board view needs this so a card can be dragged
 * into a column that currently has zero matching issues; the list/table
 * views leave it false so empty buckets don't clutter the accordion.
 */
export function getGroupOptionsFromCounts(
  grouping: IssueGroupingOptionValue,
  refs: IssueGroupingRefs,
  counts: Record<string, number>,
  keepEmpty = false,
): GroupOption[] {
  switch (grouping) {
    case 'status':
      return getStatusOptionsFromCounts(refs.statuses, counts, keepEmpty);
    case 'priority':
      return getPriorityOptionsFromCounts(
        refs.priorityLevels,
        counts,
        keepEmpty,
      );
    case 'assignee':
      return getAssigneeOptionsFromCounts(refs.members, counts, keepEmpty);
    case 'project':
      return getProjectOptionsFromCounts(
        refs.projects ?? [],
        counts,
        keepEmpty,
      );
    case 'sprint':
      return getSprintOptionsFromCounts(refs.sprints ?? [], counts, keepEmpty);
    case 'tag':
      return getTagOptionsFromCounts(refs.tags ?? [], counts, keepEmpty);
    case 'dueDate':
    case 'startDate':
      return getDateOptions()
        .filter((option) => keepEmpty || (counts[option.id] ?? 0) > 0)
        .map((option) => ({ ...option, count: counts[option.id] ?? 0 }));
    case 'none':
      return [];
  }
}

function getStatusOptionsFromCounts(
  statuses: Status[],
  counts: Record<string, number>,
  keepEmpty: boolean,
): GroupOption[] {
  return [...statuses]
    .filter((status) => keepEmpty || (counts[status.id] ?? 0) > 0)
    .sort(
      (a, b) => a.statusType - b.statusType || compareOrder(a.order, b.order),
    )
    .map((status) => ({
      ...EMPTY_DEFAULTS,
      id: status.id,
      label: status.name,
      count: counts[status.id] ?? 0,
      defaultStatusId: status.id,
    }));
}

function getPriorityOptionsFromCounts(
  priorityLevels: PriorityLevel[],
  counts: Record<string, number>,
  keepEmpty: boolean,
): GroupOption[] {
  const options: GroupOption[] = priorityLevels
    .filter(
      (priorityLevel) => keepEmpty || (counts[priorityLevel.id] ?? 0) > 0,
    )
    .map((priorityLevel) => ({
      ...EMPTY_DEFAULTS,
      id: priorityLevel.id,
      label: priorityLevel.name,
      count: counts[priorityLevel.id] ?? 0,
      defaultPriorityLevelId: priorityLevel.id,
    }));

  const noneCount = counts['none'] ?? 0;
  if (keepEmpty || noneCount > 0) {
    options.push({
      ...EMPTY_DEFAULTS,
      id: 'none',
      label: 'No priority',
      count: noneCount,
    });
  }

  return options;
}

function getAssigneeOptionsFromCounts(
  members: User[],
  counts: Record<string, number>,
  keepEmpty: boolean,
): GroupOption[] {
  const options: GroupOption[] = members
    .filter((member) => keepEmpty || (counts[member.id] ?? 0) > 0)
    .map((member) => ({
      ...EMPTY_DEFAULTS,
      id: member.id,
      label: `${member.firstName} ${member.lastName}`.trim() || member.email,
      count: counts[member.id] ?? 0,
      defaultAssigneeId: member.id,
    }));

  const noneCount = counts['none'] ?? 0;
  if (keepEmpty || noneCount > 0) {
    options.push({
      ...EMPTY_DEFAULTS,
      id: 'none',
      label: 'Unassigned',
      count: noneCount,
    });
  }

  return options;
}

function getProjectOptionsFromCounts(
  projects: Project[],
  counts: Record<string, number>,
  keepEmpty: boolean,
): GroupOption[] {
  const options: GroupOption[] = projects
    .filter((project) => keepEmpty || (counts[project.id] ?? 0) > 0)
    .map((project) => ({
      ...EMPTY_DEFAULTS,
      id: project.id,
      label: project.name,
      count: counts[project.id] ?? 0,
      defaultProjectId: project.id,
    }));

  const noneCount = counts['none'] ?? 0;
  if (keepEmpty || noneCount > 0) {
    options.push({
      ...EMPTY_DEFAULTS,
      id: 'none',
      label: 'No project',
      count: noneCount,
    });
  }

  return options;
}

function getSprintOptionsFromCounts(
  sprints: Sprint[],
  counts: Record<string, number>,
  keepEmpty: boolean,
): GroupOption[] {
  const options: GroupOption[] = sprints
    .filter((sprint) => keepEmpty || (counts[sprint.id] ?? 0) > 0)
    .map((sprint) => ({
      ...EMPTY_DEFAULTS,
      id: sprint.id,
      label: sprint.title,
      count: counts[sprint.id] ?? 0,
      defaultSprintId: sprint.id,
    }));

  const noneCount = counts['none'] ?? 0;
  if (keepEmpty || noneCount > 0) {
    options.push({
      ...EMPTY_DEFAULTS,
      id: 'none',
      label: 'No sprint',
      count: noneCount,
    });
  }

  return options;
}

function getTagOptionsFromCounts(
  tags: Tag[],
  counts: Record<string, number>,
  keepEmpty: boolean,
): GroupOption[] {
  const options: GroupOption[] = tags
    .filter((tag) => keepEmpty || (counts[tag.id] ?? 0) > 0)
    .map((tag) => ({
      ...EMPTY_DEFAULTS,
      id: tag.id,
      label: tag.name,
      count: counts[tag.id] ?? 0,
    }));

  const noneCount = counts['none'] ?? 0;
  if (keepEmpty || noneCount > 0) {
    options.push({
      ...EMPTY_DEFAULTS,
      id: 'none',
      label: 'No tags',
      count: noneCount,
    });
  }

  return options;
}

function getStatusOptions(statuses: Status[]): GroupOption[] {
  // Order by status category (Backlog, In Progress, Done, Cancelled, Duplicate)
  // first, then by `order` within a category.
  return [...statuses]
    .sort(
      (a, b) => a.statusType - b.statusType || compareOrder(a.order, b.order),
    )
    .map((status) => ({
      ...EMPTY_DEFAULTS,
      id: status.id,
      label: status.name,
      defaultStatusId: status.id,
    }));
}

function getPriorityOptions(
  issues: Issue[],
  priorityLevels: PriorityLevel[],
): GroupOption[] {
  const options: GroupOption[] = priorityLevels.map((priorityLevel) => ({
    ...EMPTY_DEFAULTS,
    id: priorityLevel.id,
    label: priorityLevel.name,
    defaultPriorityLevelId: priorityLevel.id,
  }));

  if (issues.some((issue) => issue.priorityLevelId === null)) {
    options.push({
      ...EMPTY_DEFAULTS,
      id: 'priority:none',
      label: 'No priority',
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
      ...EMPTY_DEFAULTS,
      id: member.id,
      label: `${member.firstName} ${member.lastName}`.trim() || member.email,
      defaultAssigneeId: member.id,
    }));

  if (issues.some((issue) => issue.assigneeId === null)) {
    options.push({ ...EMPTY_DEFAULTS, id: 'assignee:none', label: 'Unassigned' });
  }

  return options;
}

function getProjectOptions(issues: Issue[], projects: Project[]): GroupOption[] {
  const options: GroupOption[] = projects.map((project) => ({
    ...EMPTY_DEFAULTS,
    id: project.id,
    label: project.name,
    defaultProjectId: project.id,
  }));

  if (issues.some((issue) => issue.projectId === null)) {
    options.push({ ...EMPTY_DEFAULTS, id: 'project:none', label: 'No project' });
  }

  return options;
}

function getSprintOptions(issues: Issue[], sprints: Sprint[]): GroupOption[] {
  const options: GroupOption[] = sprints.map((sprint) => ({
    ...EMPTY_DEFAULTS,
    id: sprint.id,
    label: sprint.title,
    defaultSprintId: sprint.id,
  }));

  if (issues.some((issue) => issue.sprintId === null)) {
    options.push({ ...EMPTY_DEFAULTS, id: 'sprint:none', label: 'No sprint' });
  }

  return options;
}

function getTagOptions(issues: Issue[], tags: Tag[]): GroupOption[] {
  // Only tags actually used by the issues, in the given tag order.
  const usedTagIds = new Set(issues.flatMap((issue) => issue.tagIds));
  const options: GroupOption[] = tags
    .filter((tag) => usedTagIds.has(tag.id))
    .map((tag) => ({ ...EMPTY_DEFAULTS, id: `tag:${tag.id}`, label: tag.name }));

  if (issues.some((issue) => issue.tagIds.length === 0)) {
    options.push({ ...EMPTY_DEFAULTS, id: 'tag:none', label: 'No tags' });
  }

  return options;
}

function getDateOptions(): GroupOption[] {
  return DATE_BUCKETS.map((bucket) => ({
    ...EMPTY_DEFAULTS,
    id: bucket.id,
    label: bucket.label,
  }));
}
