import { Issue, PriorityLevel, Status, User } from '@_shared/types';
import { compareOrder } from './order-generation';
import {
  IssueSortDirection,
  IssueSortField,
} from '../../teams/team-issues/team-issues-view-settings/issue-view-settings';

export type IssueSortRefs = {
  statuses: Status[];
  priorityLevels: PriorityLevel[];
  members: User[];
};

type SortMaps = {
  statusById: Map<string, Status>;
  priorityById: Map<string, PriorityLevel>;
  userById: Map<string, User>;
};

/**
 * Returns a new array of issues sorted by the chosen field/direction. Nullable
 * fields (priority, assignee, start/due date, story points, unresolved status)
 * always sort last regardless of direction; ties fall back to the manual
 * `order` field so results are stable and match drag order within a tie.
 * Semantic fields resolve their referenced entity: status by workflow type then
 * order, priority by order, assignee by display name.
 */
export function sortIssues(
  issues: Issue[],
  field: IssueSortField,
  direction: IssueSortDirection,
  refs: IssueSortRefs,
): Issue[] {
  if (field === 'manual') {
    const sorted = [...issues].sort((a, b) => compareOrder(a.order, b.order));
    return direction === 'desc' ? sorted.reverse() : sorted;
  }

  const maps: SortMaps = {
    statusById: new Map(refs.statuses.map((s) => [s.id, s])),
    priorityById: new Map(refs.priorityLevels.map((p) => [p.id, p])),
    userById: new Map(refs.members.map((u) => [u.id, u])),
  };
  const dir = direction === 'desc' ? -1 : 1;

  return [...issues].sort((a, b) => {
    const result = compareField(a, b, field, maps, dir);
    return result !== 0 ? result : compareOrder(a.order, b.order);
  });
}

function compareField(
  a: Issue,
  b: Issue,
  field: IssueSortField,
  maps: SortMaps,
  dir: number,
): number {
  switch (field) {
    case 'manual':
      return compareOrder(a.order, b.order) * dir;
    case 'created':
      return (Date.parse(a.createdAt) - Date.parse(b.createdAt)) * dir;
    case 'updated':
      return (Date.parse(a.updatedAt) - Date.parse(b.updatedAt)) * dir;
    case 'title':
      return (
        a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }) * dir
      );
    case 'status':
      return nullableCompare(
        maps.statusById.get(a.statusId),
        maps.statusById.get(b.statusId),
        (x, y) => x.statusType - y.statusType || compareOrder(x.order, y.order),
        dir,
      );
    case 'priority':
      return nullableCompare(
        a.priorityLevelId
          ? maps.priorityById.get(a.priorityLevelId)
          : undefined,
        b.priorityLevelId
          ? maps.priorityById.get(b.priorityLevelId)
          : undefined,
        (x, y) => compareOrder(x.order, y.order),
        dir,
      );
    case 'assignee':
      return nullableCompare(
        a.assigneeId ? maps.userById.get(a.assigneeId) : undefined,
        b.assigneeId ? maps.userById.get(b.assigneeId) : undefined,
        (x, y) =>
          userName(x).localeCompare(userName(y), undefined, {
            sensitivity: 'base',
          }),
        dir,
      );
    case 'startDate':
      return nullableCompare(
        a.startDate,
        b.startDate,
        (x, y) => Date.parse(x) - Date.parse(y),
        dir,
      );
    case 'dueDate':
      return nullableCompare(
        a.dueDate,
        b.dueDate,
        (x, y) => Date.parse(x) - Date.parse(y),
        dir,
      );
    case 'storyPoints':
      return nullableCompare(
        a.storyPoints,
        b.storyPoints,
        (x, y) => x - y,
        dir,
      );
  }
}

// Compares two possibly-null values, always sorting nulls last (independent of
// direction); direction only affects the ordering of present values.
function nullableCompare<T>(
  a: T | null | undefined,
  b: T | null | undefined,
  compare: (x: T, y: T) => number,
  dir: number,
): number {
  const aNull = a === null || a === undefined;
  const bNull = b === null || b === undefined;
  if (aNull && bNull) return 0;
  if (aNull) return 1;
  if (bNull) return -1;
  return compare(a, b) * dir;
}

function userName(user: User): string {
  return `${user.firstName} ${user.lastName}`.trim() || user.email;
}
