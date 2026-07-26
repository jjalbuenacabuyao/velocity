import { inject, Service } from '@angular/core';
import { IssueRepo } from '@core/api/issue-repo';
import {
  infiniteQueryOptions,
  queryOptions,
} from '@tanstack/angular-query-experimental';
import { retryExceptClientErrors, STALE_TIME } from '@core/config';
import { IssueFilter, IssueFilterField } from '@_shared/types';
import { encodeIssueQueryParams, withGroupFilter } from '@_shared/utils';
import {
  IssueSortDirection,
  IssueSortField,
} from '../../teams/team-issues/team-issues-view-settings/issue-view-settings';

const DEFAULT_ISSUE_PAGE_LIMIT = 50;

// Parameters shared by every paginated-list query, regardless of surface
export type IssueListQueryParams = {
  filters: IssueFilter[];
  search: string;
  sortField: IssueSortField;
  sortDirection: IssueSortDirection;
  groupField?: IssueFilterField;
  groupValue?: string;
  limit?: number;
  viewMode: string;
  subGrouping: string;
  // Optional lifecycle discriminator. View-owned feeds set this so a newly
  // created view never synchronously adopts pages from an older instance.
  cacheSession?: string;
  // Only the gantt sets this — restricts results server-side to issues with a
  // start or due date so it doesn't drain every page just to filter out undated
  // issues client-side. Part of the wire params (and therefore the cache key).
  scheduled?: boolean;
};

export type IssueSummaryQueryParams = {
  filters: IssueFilter[];
  search: string;
  groupBy: string;
};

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
  if (cursor) query['cursor'] = cursor;

  return query;
}

function toSummarySearchParams(
  params: IssueSummaryQueryParams,
): Record<string, string> {
  const query = encodeIssueQueryParams(params.filters, params.search);
  query['groupBy'] = params.groupBy;
  return query;
}

@Service()
export class IssueQuery {
  private issueRepo = inject(IssueRepo);

  readonly keys = {
    issue: (issueId: string) => ['issue', issueId],
    teamIssues: (teamId: string) => ['issue', 'team', teamId],
    projectIssues: (projectId: string) => ['issue', 'project', projectId],
    subIssues: (issueId: string) => ['issue', 'sub-issues', issueId],
    blockedBy: (issueId: string) => ['issue', 'blocked-by', issueId],
    blocking: (issueId: string) => ['issue', 'blocking', issueId],
    searchIssues: (workspaceId: string, term: string) => [
      'issue',
      'search',
      workspaceId,
      term,
    ],
    // Key = serialized wire params plus client-only view/subgroup/session
    // discriminators. The session is never sent to the server; it prevents a
    // newly created view from adopting the accumulated pages of an older view
    // instance before zero-time garbage collection has completed.
    teamIssuesPage: (teamId: string, params: IssueListQueryParams) => [
      'issue',
      'team',
      teamId,
      'list',
      toListSearchParams(params, null),
      params.viewMode,
      params.subGrouping,
      params.cacheSession ?? 'shared',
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
      params.cacheSession ?? 'shared',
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
      params.cacheSession ?? 'shared',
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
      // A view switch destroys its feed directives. Drop their accumulated
      // pages immediately instead of rebuilding a deep cache on the next visit.
      gcTime: 0,
    });
  }

  teamIssuesSummary(
    workspaceId: string,
    teamId: string,
    params: IssueSummaryQueryParams,
  ) {
    return queryOptions({
      queryKey: this.keys.teamIssuesSummary(teamId, params),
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
      queryFn: ({ pageParam }) =>
        this.issueRepo.getProjectIssuesPage(
          workspaceId,
          projectId,
          toListSearchParams(params, pageParam),
        ),
      initialPageParam: null as string | null,
      getNextPageParam: (lastPage) => lastPage.nextCursor,
      staleTime: STALE_TIME,
      gcTime: 0,
    });
  }

  projectIssuesSummary(
    workspaceId: string,
    projectId: string,
    params: IssueSummaryQueryParams,
  ) {
    return queryOptions({
      queryKey: this.keys.projectIssuesSummary(projectId, params),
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
      queryFn: ({ pageParam, signal }) =>
        this.issueRepo.getMyIssuesPage(
          workspaceId,
          toListSearchParams(params, pageParam),
          signal,
        ),
      initialPageParam: null as string | null,
      getNextPageParam: (lastPage) => lastPage.nextCursor,
      staleTime: STALE_TIME,
      gcTime: 0,
    });
  }

  myIssuesSummary(workspaceId: string, params: IssueSummaryQueryParams) {
    return queryOptions({
      queryKey: this.keys.myIssuesSummary(workspaceId, params),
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
