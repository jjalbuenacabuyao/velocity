import { inject, Service } from '@angular/core';
import { SprintRepo } from '../api/sprint-repo';
import { queryOptions } from '@tanstack/angular-query-experimental';
import { STALE_TIME } from '../config';

@Service()
export class SprintQuery {
  private sprintRepo = inject(SprintRepo);

  readonly keys = {
    workspaceSprints: (workspaceId: string) => [
      'workspaces',
      workspaceId,
      'sprints',
    ],
  };

  getWorkspaceSprints(workspaceId: string) {
    return queryOptions({
      queryKey: this.keys.workspaceSprints(workspaceId),
      queryFn: () => this.sprintRepo.getWorkspaceSprints(workspaceId),
      staleTime: STALE_TIME,
    });
  }
}
