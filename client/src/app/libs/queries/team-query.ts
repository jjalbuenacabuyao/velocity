import { inject, Service } from '@angular/core';
import { TeamRepo } from '../api/team-repo';
import { queryOptions } from '@tanstack/angular-query-experimental';

@Service()
export class TeamQuery {
  private teamRepo = inject(TeamRepo);

  readonly keys = {
    workspaceTeams: (workspaceId: string) => [
      'workspaces',
      workspaceId,
      'teams',
    ],
  };

  getWorkspaceTeams(workspaceId: string) {
    return queryOptions({
      queryKey: this.keys.workspaceTeams(workspaceId),
      queryFn: () => this.teamRepo.getWorkspaceTeams(workspaceId),
    });
  }
}
