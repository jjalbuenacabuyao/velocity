import { inject, Service } from '@angular/core';
import { StatusRepo } from '@core/api/status-repo';
import { queryOptions } from '@tanstack/angular-query-experimental';
import { STALE_TIME } from '@core/config';

@Service()
export class StatusQuery {
  private statusRepo = inject(StatusRepo);

  readonly keys = {
    workspaceStatuses: (workspaceId: string) => [
      'workspaces',
      workspaceId,
      'statuses',
    ],
  };

  getWorkspaceStatuses(workspaceId: string) {
    return queryOptions({
      queryKey: this.keys.workspaceStatuses(workspaceId),
      queryFn: () => this.statusRepo.getWorkspaceStatuses(workspaceId),
      staleTime: STALE_TIME,
    });
  }
}
