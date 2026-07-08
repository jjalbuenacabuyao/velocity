import { inject, Service } from '@angular/core';
import { TeamRepo } from '../api/team-repo';
import { queryOptions } from '@tanstack/angular-query-experimental';
import { STALE_TIME } from '../config';

@Service()
export class TeamQuery {
  private teamRepo = inject(TeamRepo);

  readonly keys = {
    workspaceTeams: (workspaceId: string) => [
      'workspaces',
      workspaceId,
      'teams',
    ],
    teamMembers: (teamId: string) => ['teams', teamId, 'members'],
  };

  getWorkspaceTeams(workspaceId: string) {
    return queryOptions({
      queryKey: this.keys.workspaceTeams(workspaceId),
      queryFn: () => this.teamRepo.getWorkspaceTeams(workspaceId),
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
