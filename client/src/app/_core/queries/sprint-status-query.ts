import { inject, Service } from '@angular/core';
import { SprintStatusRepo } from '@core/api/sprint-status-repo';
import { queryOptions } from '@tanstack/angular-query-experimental';
import { STALE_TIME } from '@core/config';

@Service()
export class SprintStatusQuery {
  private sprintStatusRepo = inject(SprintStatusRepo);

  readonly keys = {
    workspaceSprintStatuses: (workspaceId: string) => [
      'workspaces',
      workspaceId,
      'sprint-statuses',
    ],
  };

  getWorkspaceSprintStatuses(workspaceId: string) {
    return queryOptions({
      queryKey: this.keys.workspaceSprintStatuses(workspaceId),
      queryFn: () =>
        this.sprintStatusRepo.getWorkspaceSprintStatuses(workspaceId),
      staleTime: STALE_TIME,
    });
  }
}
