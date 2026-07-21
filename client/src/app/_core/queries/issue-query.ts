import { inject, Service } from '@angular/core';
import { IssueRepo } from '@core/api/issue-repo';
import { queryOptions } from '@tanstack/angular-query-experimental';
import { retryExceptClientErrors, STALE_TIME } from '@core/config';

@Service()
export class IssueQuery {
  private issueRepo = inject(IssueRepo);

  readonly keys = {
    issue: (issueId: string) => ['issue', issueId],
    teamIssues: (teamId: string) => ['issue', 'team', teamId],
    projectIssues: (projectId: string) => ['issue', 'project', projectId],
    myIssues: (workspaceId: string) => ['issue', 'me', workspaceId],
    subIssues: (issueId: string) => ['issue', 'sub-issues', issueId],
    blockedBy: (issueId: string) => ['issue', 'blocked-by', issueId],
    blocking: (issueId: string) => ['issue', 'blocking', issueId],
    searchIssues: (workspaceId: string, term: string) => [
      'issue',
      'search',
      workspaceId,
      term,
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

  getMyIssues(workspaceId: string) {
    return queryOptions({
      queryKey: this.keys.myIssues(workspaceId),
      queryFn: () => this.issueRepo.getMyIssues(workspaceId),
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
      queryFn: () => this.issueRepo.searchWorkspaceIssues(workspaceId, term),
      staleTime: STALE_TIME,
    });
  }
}
