import { inject, Injectable } from '@angular/core';
import { IssueRepo } from '@core/services';
import { queryOptions } from '@tanstack/angular-query-experimental';

@Injectable({
  providedIn: 'root',
})
export class IssueQueries {
  private readonly issueRepo = inject(IssueRepo);

  readonly keys = {
    byProjectId : (projectId: number) => ['issues', 'by-project', projectId] as const
  };

  byProjectId(projectId: number) {
    return queryOptions({
      queryKey: this.keys.byProjectId(projectId),
      queryFn: () => this.issueRepo.getIssuesByProjectId(projectId),
    })
  }
}
