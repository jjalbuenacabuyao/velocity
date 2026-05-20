import { inject, Injectable } from '@angular/core';
import { TeamQueries } from '@core/queries';
import { TeamRepo } from '@core/services';
import { CreateTeamRequest, Team } from '@core/types';
import { mutationOptions, QueryClient } from '@tanstack/angular-query-experimental';

@Injectable({
  providedIn: 'root',
})
export class TeamMutations {
  private readonly teamRepo = inject(TeamRepo);
  private readonly teamQueries = inject(TeamQueries);
  private readonly queryClient = inject(QueryClient);

  create(workspaceId: number) {
    return mutationOptions({
      mutationKey: ['teams', 'create', workspaceId],
      mutationFn: (request: CreateTeamRequest) => this.teamRepo.createTeam(request),
      onSuccess: (team) => {
        this.queryClient.setQueryData<Team[]>(
          this.teamQueries.keys.byWorkspaceId(workspaceId),
          (current = []) => [...current, team],
        );
      },
    });
  }
}
