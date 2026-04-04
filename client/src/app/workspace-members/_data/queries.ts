import { inject, Injectable } from '@angular/core';
import { WorkspaceQueries } from '@core/queries';
import { injectQuery } from '@tanstack/angular-query-experimental';

@Injectable()
export class Queries {
  private readonly workspaceQueries = inject(WorkspaceQueries);

  workspaceMembersQuery(workspaceId: number) {
    return injectQuery(() => ({
      ...this.workspaceQueries.membersByWorkspaceId(workspaceId),
      enabled: workspaceId > 0,
    }));
  }
}
