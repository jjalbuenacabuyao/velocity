import { inject, Service } from '@angular/core';
import { IssueRepo } from '@core/api/issue-repo';
import { infiniteQueryOptions, queryOptions } from '@tanstack/angular-query';
import { DateTime } from 'luxon';
import { retryExceptClientErrors, STALE_TIME } from '@core/config';
import { IssueQueryFilter, IssueQueryFilterField } from '@_shared/types';
import { encodeIssueQueryParams, withGroupFilter } from '@_shared/utils';
import {
  IssueSortDirection,
  IssueSortField,
} from '../../teams/team-issues/team-issues-view-settings/issue-view-settings';

const DEFAULT_ISSUE_PAGE_LIMIT = 50;

// While a list or summary refetches (a new search, filter or sort), keep showing
// the previous result instead of dropping the view back to skeletons. The
// result is only reused when `isSame` says it still describes the same thing:
// switching team or grouping must not show the other team's issues or counts
// that belong to another grouping.
function keepPreviousWithin(
  isSame: (previousKey: readonly unknown[]) => boolean,
) {
  return <T>(
    previousData: T | undefined,
    previousQuery: { queryKey: readonly unknown[] } | undefined,
  ): T | undefined =>
    previousQuery && isSame(previousQuery.queryKey) ? previousData : undefined;
}

// Summary keys end in the params object: [..., scope id, 'summary', params].
function keepSummaryWithin(scopeId: string, groupBy: string) {
  return keepPreviousWithin(
    (key) =>
      key[2] === scopeId &&
      (key[4] as IssueSummaryQueryParams | undefined)?.groupBy === groupBy,
  );
}

export type IssueListQueryParams = {
  filters: IssueQueryFilter[];
  search: string;
  sortField: IssueSortField;
  sortDirection: IssueSortDirection;
  groupField?: IssueQueryFilterField;
  groupValue?: string;
  limit?: number;
  viewMode: string;
  subGrouping: string;
  // Only the gantt sets this — restricts results server-side to issues with a
  // start or due date so it doesn't drain every page just to filter out undated
  // issues client-side. Part of the wire params (and therefore the cache key).
  scheduled?: boolean;
  // Only the calendar sets this: the days it shows, the last one included.
  within?: { from: string; to: string };
  // Only the calendar sets this: unfinished issues without a start or due date.
  unscheduled?: boolean;
};

export type IssueSummaryQueryParams = {
  filters: IssueQueryFilter[];
  search: string;
  groupBy: string;
  // Counts sub-issues as well as top-level issues. Only team summaries take it.
  subIssues?: boolean;
};

// The server groups and filters by due and start date against the user's day,
// not its own.
function withToday(query: Record<string, string>): Record<string, string> {
  const today = DateTime.now().toISODate();
  if (today) query['today'] = today;
  return query;
}

function toListSearchParams(
  params: IssueListQueryParams,
  cursor: string | null,
): Record<string, string> {
  const filters =
    params.groupField && params.groupValue !== undefined
      ? withGroupFilter(params.filters, params.groupField, params.groupValue)
      : params.filters;

  const query = encodeIssueQueryParams(filters, params.search);
  query['sort'] = params.sortField;
  query['dir'] = params.sortDirection;
  query['limit'] = String(params.limit ?? DEFAULT_ISSUE_PAGE_LIMIT);
  if (params.scheduled) query['scheduled'] = 'true';
  if (params.within) Object.assign(query, params.within);
  if (params.unscheduled) query['unscheduled'] = 'true';
  if (cursor) query['cursor'] = cursor;

  return withToday(query);
}

function toSummarySearchParams(
  params: IssueSummaryQueryParams,
): Record<string, string> {
  const query = encodeIssueQueryParams(params.filters, params.search);
  query['groupBy'] = params.groupBy;
  if (params.subIssues) query['subIssues'] = 'true';
  return withToday(query);
}

@Service()
export class IssueQuery {
  private issueRepo = inject(IssueRepo);

  readonly keys = {
    issue: (issueId: string) => ['issue', issueId],
    teamIssues: (teamId: string) => ['issue', 'team', teamId],
    projectIssues: (projectId: string) => ['issue', 'project', projectId],
    sprintIssues: (sprintId: string) => ['issue', 'sprint', sprintId],
    subIssues: (issueId: string) => ['issue', 'sub-issues', issueId],
    blockedBy: (issueId: string) => ['issue', 'blocked-by', issueId],
    blocking: (issueId: string) => ['issue', 'blocking', issueId],
    duplicateOf: (issueId: string) => ['issue', 'duplicate-of', issueId],
    duplicates: (issueId: string) => ['issue', 'duplicates', issueId],
    timesSpent: ['issue', 'time-spent'],
    timeSpent: (issueId: string) => [...this.keys.timesSpent, issueId],
    searchIssues: (workspaceId: string, term: string) => [
      'issue',
      'search',
      workspaceId,
      term,
    ],
    teamIssuesPage: (teamId: string, params: IssueListQueryParams) => [
      'issue',
      'team',
      teamId,
      'list',
      toListSearchParams(params, null),
      params.viewMode,
      params.subGrouping,
    ],
    teamIssuesSummary: (teamId: string, params: IssueSummaryQueryParams) => [
      'issue',
      'team',
      teamId,
      'summary',
      params,
    ],
    projectIssuesPage: (projectId: string, params: IssueListQueryParams) => [
      'issue',
      'project',
      projectId,
      'list',
      toListSearchParams(params, null),
      params.viewMode,
      params.subGrouping,
    ],
    projectIssuesSummary: (
      projectId: string,
      params: IssueSummaryQueryParams,
    ) => ['issue', 'project', projectId, 'summary', params],
    myIssuesPage: (workspaceId: string, params: IssueListQueryParams) => [
      'issue',
      'me',
      workspaceId,
      'list',
      toListSearchParams(params, null),
      params.viewMode,
      params.subGrouping,
    ],
    myIssuesSummary: (workspaceId: string, params: IssueSummaryQueryParams) => [
      'issue',
      'me',
      workspaceId,
      'summary',
      params,
    ],
  };

  getIssueById(workspaceId: string, issueId: string) {
    return queryOptions({
      queryKey: this.keys.issue(issueId),
      queryFn: () => this.issueRepo.getIssueById(workspaceId, issueId),
      retry: retryExceptClientErrors,
      staleTime: STALE_TIME,
    });
  }

  getTeamIssues(workspaceId: string, teamId: string) {
    return queryOptions({
      queryKey: this.keys.teamIssues(teamId),
      queryFn: () => this.issueRepo.getTeamIssues(workspaceId, teamId),
      staleTime: STALE_TIME,
    });
  }

  getProjectIssues(workspaceId: string, projectId: string) {
    return queryOptions({
      queryKey: this.keys.projectIssues(projectId),
      queryFn: () => this.issueRepo.getProjectIssues(workspaceId, projectId),
      staleTime: STALE_TIME,
    });
  }

  getSprintIssues(workspaceId: string, sprintId: string) {
    return queryOptions({
      queryKey: this.keys.sprintIssues(sprintId),
      queryFn: () => this.issueRepo.getSprintIssues(workspaceId, sprintId),
      staleTime: STALE_TIME,
    });
  }

  getSubIssues(workspaceId: string, issueId: string) {
    return queryOptions({
      queryKey: this.keys.subIssues(issueId),
      queryFn: () => this.issueRepo.getSubIssues(workspaceId, issueId),
      staleTime: STALE_TIME,
    });
  }

  getBlockedByIssues(workspaceId: string, issueId: string) {
    return queryOptions({
      queryKey: this.keys.blockedBy(issueId),
      queryFn: () => this.issueRepo.getBlockedByIssues(workspaceId, issueId),
      staleTime: STALE_TIME,
    });
  }

  getBlockingIssues(workspaceId: string, issueId: string) {
    return queryOptions({
      queryKey: this.keys.blocking(issueId),
      queryFn: () => this.issueRepo.getBlockingIssues(workspaceId, issueId),
      staleTime: STALE_TIME,
    });
  }

  getDuplicateOf(workspaceId: string, issueId: string) {
    return queryOptions({
      queryKey: this.keys.duplicateOf(issueId),
      queryFn: () => this.issueRepo.getDuplicateOf(workspaceId, issueId),
      staleTime: STALE_TIME,
    });
  }

  getDuplicates(workspaceId: string, issueId: string) {
    return queryOptions({
      queryKey: this.keys.duplicates(issueId),
      queryFn: () => this.issueRepo.getDuplicates(workspaceId, issueId),
      staleTime: STALE_TIME,
    });
  }

  getTimeSpent(workspaceId: string, issueId: string) {
    return queryOptions({
      queryKey: this.keys.timeSpent(issueId),
      queryFn: () => this.issueRepo.getTimeSpent(workspaceId, issueId),
      retry: retryExceptClientErrors,
      staleTime: STALE_TIME,
    });
  }

  searchWorkspaceIssues(workspaceId: string, term: string) {
    return queryOptions({
      queryKey: this.keys.searchIssues(workspaceId, term),
      queryFn: ({ signal }) =>
        this.issueRepo.searchWorkspaceIssues(workspaceId, term, signal),
      staleTime: STALE_TIME,
    });
  }

  teamIssuesPage(
    workspaceId: string,
    teamId: string,
    params: IssueListQueryParams,
  ) {
    return infiniteQueryOptions({
      queryKey: this.keys.teamIssuesPage(teamId, params),
      placeholderData: keepPreviousWithin((key) => key[2] === teamId),
      queryFn: ({ pageParam, signal }) =>
        this.issueRepo.getTeamIssuesPage(
          workspaceId,
          teamId,
          toListSearchParams(params, pageParam),
          signal,
        ),
      initialPageParam: null as string | null,
      getNextPageParam: (lastPage) => lastPage.nextCursor,
      staleTime: STALE_TIME,
    });
  }

  teamIssuesSummary(
    workspaceId: string,
    teamId: string,
    params: IssueSummaryQueryParams,
  ) {
    return queryOptions({
      queryKey: this.keys.teamIssuesSummary(teamId, params),
      placeholderData: keepSummaryWithin(teamId, params.groupBy),
      queryFn: ({ signal }) =>
        this.issueRepo.getTeamIssuesSummary(
          workspaceId,
          teamId,
          toSummarySearchParams(params),
          signal,
        ),
      staleTime: STALE_TIME,
    });
  }

  projectIssuesPage(
    workspaceId: string,
    projectId: string,
    params: IssueListQueryParams,
  ) {
    return infiniteQueryOptions({
      queryKey: this.keys.projectIssuesPage(projectId, params),
      placeholderData: keepPreviousWithin((key) => key[2] === projectId),
      queryFn: ({ pageParam }) =>
        this.issueRepo.getProjectIssuesPage(
          workspaceId,
          projectId,
          toListSearchParams(params, pageParam),
        ),
      initialPageParam: null as string | null,
      getNextPageParam: (lastPage) => lastPage.nextCursor,
      staleTime: STALE_TIME,
    });
  }

  projectIssuesSummary(
    workspaceId: string,
    projectId: string,
    params: IssueSummaryQueryParams,
  ) {
    return queryOptions({
      queryKey: this.keys.projectIssuesSummary(projectId, params),
      placeholderData: keepSummaryWithin(projectId, params.groupBy),
      queryFn: () =>
        this.issueRepo.getProjectIssuesSummary(
          workspaceId,
          projectId,
          toSummarySearchParams(params),
        ),
      staleTime: STALE_TIME,
    });
  }

  myIssuesPage(workspaceId: string, params: IssueListQueryParams) {
    return infiniteQueryOptions({
      queryKey: this.keys.myIssuesPage(workspaceId, params),
      placeholderData: keepPreviousWithin((key) => key[2] === workspaceId),
      queryFn: ({ pageParam, signal }) =>
        this.issueRepo.getMyIssuesPage(
          workspaceId,
          toListSearchParams(params, pageParam),
          signal,
        ),
      initialPageParam: null as string | null,
      getNextPageParam: (lastPage) => lastPage.nextCursor,
      staleTime: STALE_TIME,
    });
  }

  myIssuesSummary(workspaceId: string, params: IssueSummaryQueryParams) {
    return queryOptions({
      queryKey: this.keys.myIssuesSummary(workspaceId, params),
      placeholderData: keepSummaryWithin(workspaceId, params.groupBy),
      queryFn: ({ signal }) =>
        this.issueRepo.getMyIssuesSummary(
          workspaceId,
          toSummarySearchParams(params),
          signal,
        ),
      staleTime: STALE_TIME,
    });
  }
}
