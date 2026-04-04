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

  create(projectId: number) {
    return mutationOptions({
      mutationKey: ['issues', 'create', projectId],
      mutationFn: (req: CreateIssueRequest) => this.issueRepo.createIssue(req),
      onSuccess: () => this.invalidateIssueQuery(projectId),
    });
  }

  update(projectId: number) {
    return mutationOptions({
      mutationKey: ['issues', 'update', projectId],
      mutationFn: ({ id, req }: { id: number; req: UpdateIssueRequest }) =>
        this.issueRepo.updateIssue(id, req),
      onSuccess: () => this.invalidateIssueQuery(projectId),
    });
  }

  delete(projectId: number) {
    return mutationOptions({
      mutationKey: ['issues', 'delete', projectId],
      mutationFn: (issueId: number) => this.issueRepo.deleteIssue(issueId, projectId),
      onSuccess: () => this.invalidateIssueQuery(projectId),
    });
  }

  private invalidateIssueQuery(projectId: number) {
    return this.queryClient.invalidateQueries({
      queryKey: this.issueQueries.keys.byProjectId(projectId),
    });
  }
}
