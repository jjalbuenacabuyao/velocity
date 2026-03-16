import { inject, Injectable } from '@angular/core';
import { WorkspaceRepo } from '@core/services';
import { injectQuery } from '@tanstack/angular-query-experimental';

@Injectable()
export class Queries {
  private readonly workspaceRepo = inject(WorkspaceRepo);

  workspaceMembersQuery(workspaceId: number) {
    return injectQuery(() => ({
      queryKey: ['workspace-members', workspaceId],
      queryFn: () => this.workspaceRepo.getWorkspaceMembers(workspaceId),
      enabled: workspaceId > 0,
    }));
  }
}
