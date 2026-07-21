import { DateTime } from 'luxon';
import { Issue, Sprint } from '@_shared/types';
import { IssueGroupingOptionValue } from '../../teams/team-issues/team-issues-view-settings/issue-view-settings';
import {
  buildIssueGroups,
  IssueGroupingRefs,
  IssueGroupNode,
} from './issue-grouping';

export const NO_SPRINT_GROUP_ID = 'sprint:none';

export type SprintGroupNode = {
  id: string;
  label: string;
  sprint: Sprint | null;
  issues: Issue[];
  children: IssueGroupNode[];
  defaultSprintId: string | null;
};

/**
 * Bucket (already-filtered) issues by sprint, sorted by start date then
 * createdAt, with an optional trailing "No sprint" group. When `subGrouping`
 * is not `'none'` each group's `children` are filled by delegating to
 * `buildIssueGroups`, so the sprint list and sprint table views stay
 * consistent (same rationale as `buildIssueGroups` itself). `searchTerm`, when
 * provided, filters groups by their label.
 */
export function buildSprintGroups(
  issues: Issue[],
  sprints: Sprint[],
  subGrouping: IssueGroupingOptionValue,
  refs: IssueGroupingRefs,
  searchTerm = '',
): SprintGroupNode[] {
  const orderedSprints = sortSprints(sprints);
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

  const groups: SprintGroupNode[] = orderedSprints.map((sprint) => ({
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

  const term = searchTerm.trim().toLowerCase();
  const filteredGroups =
    term === ''
      ? groups
      : groups.filter((group) => group.label.toLowerCase().includes(term));

  if (subGrouping === 'none') return filteredGroups;

  return filteredGroups.map((group) => ({
    ...group,
    children: buildIssueGroups(group.issues, subGrouping, 'none', refs),
  }));
}

function sortSprints(sprints: Sprint[]): Sprint[] {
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
