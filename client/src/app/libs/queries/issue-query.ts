import { inject, Service } from '@angular/core';
import { IssueRepo } from '../api/issue-repo';
import { queryOptions } from '@tanstack/angular-query-experimental';
import { STALE_TIME } from '../config';

@Service()
export class IssueQuery {
  private issueRepo = inject(IssueRepo);

  readonly keys = {
    issue: (issueId: string) => ['issue', issueId],
    teamIssues: (teamId: string) => ['issue', 'team', teamId],
  };

  getIssueById(workspaceId: string, issueId: string) {
    return queryOptions({
      queryKey: this.keys.issue(issueId),
      queryFn: () => this.issueRepo.getIssueById(workspaceId, issueId),
    });
  }

  getTeamIssues(workspaceId: string, teamId: string) {
    return queryOptions({
      queryKey: this.keys.teamIssues(teamId),
      queryFn: () => this.issueRepo.getTeamIssues(workspaceId, teamId),
      staleTime: STALE_TIME,
    });
  }
}
