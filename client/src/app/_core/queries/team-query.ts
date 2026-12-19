import { inject, Service } from '@angular/core';
import { TeamRepo } from '@core/api/team-repo';
import {
  queryOptions,
  QueryClient,
} from '@tanstack/angular-query-experimental';
import { retryExceptClientErrors, STALE_TIME } from '@core/config';
import { Team } from '@_shared/types';
import { CurrentUserQuery } from './current-user-query';

@Service()
export class TeamQuery {
  private teamRepo = inject(TeamRepo);
  private queryClient = inject(QueryClient);
  private currentUserQuery = inject(CurrentUserQuery);

  readonly keys = {
    team: (teamId: string) => ['teams', teamId],
    workspaceTeams: (workspaceId: string) => [
      'workspaces',
      workspaceId,
      'teams',
    ],
    teamMembers: (teamId: string) => ['teams', teamId, 'members'],
  };

  getTeamById(workspaceId: string, teamId: string) {
    return queryOptions({
      queryKey: this.keys.team(teamId),
      queryFn: () => this.teamRepo.getTeamById(workspaceId, teamId),
      staleTime: STALE_TIME,
      retry: retryExceptClientErrors,
      initialData: () => this.seedFromTeamLists(workspaceId, teamId)?.team,
      initialDataUpdatedAt: () =>
        this.seedFromTeamLists(workspaceId, teamId)?.updatedAt,
    });
  }

  private seedFromTeamLists(workspaceId: string, teamId: string) {
    const listKeys = [
      this.keys.workspaceTeams(workspaceId),
      this.currentUserQuery.keys.myTeams(workspaceId),
    ];

    for (const queryKey of listKeys) {
      const team = this.queryClient
        .getQueryData<Team[]>(queryKey)
        ?.find((team) => team.id === teamId);
      if (!team) continue;

      return {
        team,
        updatedAt: this.queryClient.getQueryState(queryKey)?.dataUpdatedAt,
      };
    }

    return undefined;
  }

  getWorkspaceTeams(workspaceId: string) {
    return queryOptions({
      queryKey: this.keys.workspaceTeams(workspaceId),
      queryFn: () => this.teamRepo.getWorkspaceTeams(workspaceId),
      staleTime: STALE_TIME,
    });
  }

  getTeamMembers(workspaceId: string, teamId: string) {
    return queryOptions({
      queryKey: this.keys.teamMembers(teamId),
      queryFn: () => this.teamRepo.getTeamMembers(workspaceId, teamId),
      staleTime: STALE_TIME,
    });
  }
}
