import { inject, Injectable } from '@angular/core';
import { WorkspaceRepo } from '@core/api/workspace-repo';
import { queryOptions } from '@tanstack/angular-query-experimental';
import { retryExceptClientErrors, STALE_TIME } from '@core/config';

@Injectable({
  providedIn: 'root',
})
export class WorkspaceQuery {
  private workspaceRepo = inject(WorkspaceRepo);

  readonly keys = {
    workspace: (workspaceId: string) => ['workspaces', workspaceId],
  };

  getById(workspaceId: string) {
    return queryOptions({
      queryKey: this.keys.workspace(workspaceId),
      queryFn: () => this.workspaceRepo.getWorkspaceById(workspaceId),
      staleTime: STALE_TIME,
      retry: retryExceptClientErrors,
    });
  }
}
