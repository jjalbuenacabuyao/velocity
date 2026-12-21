import { inject, Service } from '@angular/core';
import { SprintRepo } from '@core/api/sprint-repo';
import { QueryClient, queryOptions } from '@tanstack/angular-query';
import { STALE_TIME } from '@core/config';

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
    teamSprintsWithProgress: (workspaceId: string, teamId: string) => [
      'workspaces',
      workspaceId,
      'teams',
      teamId,
      'sprints',
      'progress',
    ],
  };

  getTeamSprints(workspaceId: string, teamId: string) {
    return queryOptions({
      queryKey: this.keys.teamSprints(workspaceId, teamId),
      queryFn: () => this.sprintRepo.getTeamSprints(workspaceId, teamId),
      staleTime: STALE_TIME,
    });
  }

  getTeamSprintsWithProgress(workspaceId: string, teamId: string) {
    return queryOptions({
      queryKey: this.keys.teamSprintsWithProgress(workspaceId, teamId),
      queryFn: () =>
        this.sprintRepo.getTeamSprintsWithProgress(workspaceId, teamId),
      staleTime: STALE_TIME,
    });
  }
}

/** The counts of each sprint's issues, which a change to any issue may move. */
export function invalidateSprintProgress(queryClient: QueryClient) {
  queryClient.invalidateQueries({
    predicate: ({ queryKey }) =>
      queryKey[4] === 'sprints' && queryKey[5] === 'progress',
  });
}
