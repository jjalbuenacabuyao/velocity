import { inject, Injectable } from '@angular/core';
import { WorkspaceRepo } from '@core/services';
import { queryOptions } from '@tanstack/angular-query-experimental';

@Injectable({
  providedIn: 'root',
})
export class WorkspaceQueries {
  private readonly workspaceRepo = inject(WorkspaceRepo);
  private readonly staleTime = 5 * 60 * 1000;

  readonly keys = {
    byId: (workspaceId: number) => ['workspace', workspaceId] as const,
    membersByWorkspaceId: (workspaceId: number) => ['workspace-members', workspaceId] as const,
    mine: ['my-workspaces'] as const,
  };

  byId(workspaceId: number) {
    return queryOptions({
      queryKey: this.keys.byId(workspaceId),
      queryFn: () => this.workspaceRepo.getWorkspaceById(workspaceId),
      staleTime: this.staleTime,
    });
  }

  membersByWorkspaceId(workspaceId: number) {
    return queryOptions({
      queryKey: this.keys.membersByWorkspaceId(workspaceId),
      queryFn: () => this.workspaceRepo.getWorkspaceMembers(workspaceId),
      staleTime: this.staleTime,
    });
  }

  mine() {
    return queryOptions({
      queryKey: this.keys.mine,
      queryFn: () => this.workspaceRepo.getMyWorkspaces(),
      staleTime: this.staleTime,
    });
  }
}
