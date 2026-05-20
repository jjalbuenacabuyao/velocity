import { inject, Injectable } from '@angular/core';
import { IssueQueries } from '@core/queries';
import { IssueRepo } from '@core/services';
import { CreateIssueRequest, UpdateIssueRequest } from '@core/types';
import { mutationOptions, QueryClient } from '@tanstack/angular-query-experimental';

@Injectable({
  providedIn: 'root',
})
export class IssueMutations {
  private readonly issueRepo = inject(IssueRepo);
  private readonly issueQueries = inject(IssueQueries);
  private readonly queryClient = inject(QueryClient);

  create(teamId: number) {
    return mutationOptions({
      mutationKey: ['issues', 'create', teamId],
      mutationFn: (req: CreateIssueRequest) => this.issueRepo.createIssue(req),
      onSuccess: () => this.invalidateIssueQuery(teamId),
    });
  }

  update(teamId: number) {
    return mutationOptions({
      mutationKey: ['issues', 'update', teamId],
      mutationFn: ({ id, req }: { id: number; req: UpdateIssueRequest }) =>
        this.issueRepo.updateIssue(id, req),
      onSuccess: () => this.invalidateIssueQuery(teamId),
    });
  }

  delete(teamId: number) {
    return mutationOptions({
      mutationKey: ['issues', 'delete', teamId],
      mutationFn: (issueId: number) => this.issueRepo.deleteIssue(issueId, teamId),
      onSuccess: () => this.invalidateIssueQuery(teamId),
    });
  }

  private invalidateIssueQuery(teamId: number) {
    return this.queryClient.invalidateQueries({
      queryKey: this.issueQueries.keys.byTeamId(teamId),
    });
  }
}
