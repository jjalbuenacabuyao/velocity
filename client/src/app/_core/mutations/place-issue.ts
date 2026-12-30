import { InfiniteData, QueryClient } from '@tanstack/angular-query';
import { IssueSummaryQueryParams } from '@core/queries/issue-query';
import {
  Issue,
  IssueGroupCount,
  IssueListPage,
  IssueQueryFilter,
  IssueSummaryResponse,
  NO_VALUE_FILTER_ID,
} from '@_shared/types';
import {
  dateBucketKey,
  decodeIssueFilters,
  filterIssues,
  issueComparator,
  IssueSortRefs,
} from '@_shared/utils';
import {
  coerceIssueSortDirection,
  coerceIssueSortField,
} from '../../teams/team-issues/team-issues-view-settings/issue-view-settings';

// Puts a changed issue where it belongs in the lists and counts that sprint
// planning has cached for the team, leaving them as the server would once the
// change is saved.
export function placeIssue(
  queryClient: QueryClient,
  teamId: string,
  from: Issue,
  to: Issue,
  refs: IssueSortRefs,
) {
  for (const { queryKey } of queryClient
    .getQueryCache()
    .findAll({ queryKey: ['issue', 'team', teamId] })) {
    const [, , , kind, params, viewMode] = queryKey;

    if (kind === 'list' && viewMode === 'sprint-planning') {
      const listParams = params as Record<string, string>;
      const holds = matcher(
        decodeIssueFilters(listParams),
        listParams['search'] ?? '',
      );
      if (!holds(from) && !holds(to)) continue;

      const compare = issueComparator(
        coerceIssueSortField(listParams['sort']),
        coerceIssueSortDirection(listParams['dir']),
        refs,
      );
      queryClient.setQueryData<InfiniteData<IssueListPage>>(
        queryKey,
        (list) =>
          list &&
          (holds(to) ? withIssue(list, to, compare) : withoutIssue(list, from)),
      );
    }

    if (kind === 'summary') {
      const { filters, search, groupBy } = params as IssueSummaryQueryParams;
      const holds = matcher(filters, search);

      queryClient.setQueryData<IssueSummaryResponse>(queryKey, (summary) => {
        if (!summary) return summary;

        let counted = summary;
        if (holds(from)) counted = recount(counted, groupBy, from, -1);
        if (holds(to)) counted = recount(counted, groupBy, to, 1);

        return counted;
      });
    }
  }
}

function matcher(filters: IssueQueryFilter[], search: string) {
  const term = search.trim().toLowerCase();

  return (issue: Issue): boolean =>
    [issue.issueKey, issue.title].some((text) =>
      text.toLowerCase().includes(term),
    ) &&
    filters.every((filter) => {
      const { field, operator, values } = filter;
      // Every issue on the page is the team's.
      if (field === 'team') return true;
      if (field === 'sprint') {
        const held = values.includes(issue.sprintId ?? 'unplanned');
        return held === (operator === 'is');
      }

      return filterIssues([issue], [{ ...filter, field }]).length > 0;
    });
}

function withoutIssue(
  list: InfiniteData<IssueListPage>,
  { id }: Issue,
): InfiniteData<IssueListPage> {
  return {
    ...list,
    pages: list.pages.map((page) => ({
      ...page,
      items: page.items.filter((issue) => issue.id !== id),
    })),
  };
}

function withIssue(
  list: InfiniteData<IssueListPage>,
  added: Issue,
  compare: (a: Issue, b: Issue) => number,
): InfiniteData<IssueListPage> {
  const { pages, ...rest } = withoutIssue(list, added);
  // The server puts issues that sort the same in the order of their ids.
  const isLater = (issue: Issue) =>
    (compare(issue, added) || (issue.id > added.id ? 1 : -1)) > 0;

  const found = pages.findIndex((page) => page.items.some(isLater));
  const target = found === -1 ? pages.length - 1 : found;

  return {
    ...rest,
    pages: pages.map((page, index) => {
      if (index !== target) return page;

      const later = page.items.findIndex(isLater);
      const at = later === -1 ? page.items.length : later;

      return {
        ...page,
        items: [...page.items.slice(0, at), added, ...page.items.slice(at)],
      };
    }),
  };
}

function groupKeysOf(issue: Issue, groupBy: string): string[] {
  switch (groupBy) {
    case 'status':
      return [issue.statusId];
    case 'priority':
      return [issue.priorityLevelId ?? NO_VALUE_FILTER_ID];
    case 'assignee':
      return [issue.assigneeId ?? NO_VALUE_FILTER_ID];
    case 'project':
      return [issue.projectId ?? NO_VALUE_FILTER_ID];
    case 'sprint':
      return [issue.sprintId ?? NO_VALUE_FILTER_ID];
    case 'tag':
      return issue.tagIds.length > 0 ? issue.tagIds : [NO_VALUE_FILTER_ID];
    case 'startDate':
      return [dateBucketKey(issue.startDate)];
    case 'dueDate':
      return [dateBucketKey(issue.dueDate)];
    default:
      return [];
  }
}

function recount(
  summary: IssueSummaryResponse,
  groupBy: string,
  issue: Issue,
  change: 1 | -1,
): IssueSummaryResponse {
  const points = change * (issue.storyPoints ?? 0);
  const unestimated = issue.storyPoints === null ? change : 0;

  const groups = new Map(
    summary.groups.map((group) => [group.groupKey, group]),
  );
  for (const groupKey of groupKeysOf(issue, groupBy)) {
    const group: IssueGroupCount = groups.get(groupKey) ?? {
      groupKey,
      count: 0,
      storyPointsSum: 0,
      unestimated: 0,
    };
    groups.set(groupKey, {
      groupKey,
      count: Math.max(0, group.count + change),
      storyPointsSum: Math.max(0, group.storyPointsSum + points),
      unestimated: Math.max(0, group.unestimated + unestimated),
    });
  }

  return {
    ...summary,
    groups: [...groups.values()],
    total: Math.max(0, summary.total + change),
    storyPointsSum: Math.max(0, summary.storyPointsSum + points),
    unestimated: Math.max(0, summary.unestimated + unestimated),
  };
}
