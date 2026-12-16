import { inject, Service } from '@angular/core';
import { PriorityLevelRepo } from '@core/api/priority-level-repo';
import { queryOptions } from '@tanstack/angular-query-experimental';
import { STALE_TIME } from '@core/config';

@Service()
export class PriorityLevelQuery {
  private priorityLevelRepo = inject(PriorityLevelRepo);

  readonly keys = {
    workspacePriorityLevels: (workspaceId: string) => [
      'workspaces',
      workspaceId,
      'priority-levels',
    ],
  };

  getWorkspacePriorityLevels(workspaceId: string) {
    return queryOptions({
      queryKey: this.keys.workspacePriorityLevels(workspaceId),
      queryFn: () =>
        this.priorityLevelRepo.getWorkspacePriotityLevels(workspaceId),
      staleTime: STALE_TIME,
    });
  }
}
