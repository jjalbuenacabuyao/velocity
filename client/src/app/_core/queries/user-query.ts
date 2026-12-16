import { inject, Service } from '@angular/core';
import { UserRepo } from '@core/api/user-repo';
import { queryOptions } from '@tanstack/angular-query-experimental';
import { STALE_TIME } from '@core/config';

@Service()
export class UserQuery {
  private userRepo = inject(UserRepo);

  readonly keys = {
    workspaceMembers: (workspaceId: string) => [
      'workspaces',
      workspaceId,
      'members',
    ],
  };

  getWorkspaceMembers(workspaceId: string) {
    return queryOptions({
      queryKey: this.keys.workspaceMembers(workspaceId),
      queryFn: () => this.userRepo.getWorkspaceMembers(workspaceId),
      staleTime: STALE_TIME,
    });
  }
}
