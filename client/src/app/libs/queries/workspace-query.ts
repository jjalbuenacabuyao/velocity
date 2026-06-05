import { inject, Injectable } from '@angular/core';
import { WorkspaceRepo } from '../api/workspace-repo';
import { queryOptions } from '@tanstack/angular-query-experimental';
import { STALE_TIME } from '../config';

@Injectable({
  providedIn: 'root',
})
export class WorkspaceQuery {
  private workspaceRepo = inject(WorkspaceRepo);

  readonly keys = {
    workspace: (workspaceId: string) => ['workspaces', workspaceId],
    workspacePriorityLevels: (workspaceId: string) => [
      'workspaces',
      workspaceId,
      'priority-levels',
    ],
    workspaceStatuses: (workspaceId: string) => ['workspaces', workspaceId, 'statuses'],
    workspaceMembers: (workspaceId: string) => ['workspaces', workspaceId, 'members'],
  };

  getById(workspaceId: string) {
    return queryOptions({
      queryKey: this.keys.workspace(workspaceId),
      queryFn: () => this.workspaceRepo.getWorkspaceById(workspaceId),
      staleTime: STALE_TIME,
    });
  }

  getWorkspacePriorityLevels(workspaceId: string) {
    return queryOptions({
      queryKey: this.keys.workspacePriorityLevels(workspaceId),
      queryFn: () => this.workspaceRepo.getWorkspacePriotityLevels(workspaceId),
      staleTime: STALE_TIME,
    });
  }

  getWorkspaceStatuses(workspaceId: string) {
    return queryOptions({
      queryKey: this.keys.workspaceStatuses(workspaceId),
      queryFn: () => this.workspaceRepo.getWorkspaceStatuses(workspaceId),
      staleTime: STALE_TIME,
    });
  }

  getWorkspaceMembers(workspaceId: string) {
    return queryOptions({
      queryKey: this.keys.workspaceMembers(workspaceId),
      queryFn: () => this.workspaceRepo.getWorkspaceMembers(workspaceId),
      staleTime: STALE_TIME,
    });
  }
}
