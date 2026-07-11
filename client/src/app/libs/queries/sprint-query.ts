import { inject, Service } from '@angular/core';
import { SprintRepo } from '../api/sprint-repo';
import { queryOptions } from '@tanstack/angular-query-experimental';
import { STALE_TIME } from '../config';

@Service()
export class SprintQuery {
  private sprintRepo = inject(SprintRepo);

  readonly keys = {
    teamSprints: (workspaceId: string, teamId: string) => [
      'workspaces',
      workspaceId,
      'teams',
      teamId,
      'sprints',
    ],
  };

  getTeamSprints(workspaceId: string, teamId: string) {
    return queryOptions({
      queryKey: this.keys.teamSprints(workspaceId, teamId),
      queryFn: () => this.sprintRepo.getTeamSprints(workspaceId, teamId),
      staleTime: STALE_TIME,
    });
  }
}
