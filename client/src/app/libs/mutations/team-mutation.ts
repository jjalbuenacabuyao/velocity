import { inject, Service } from '@angular/core';
import { TeamRepo } from '../api/team-repo';
import { CreateTeamRequest } from '../types';
import {
  mutationOptions,
  QueryClient,
} from '@tanstack/angular-query-experimental';
import { TeamQuery } from '../queries/team-query';
import { CurrentUserQuery } from '../queries';

@Service()
export class TeamMutation {
  private queryClient = inject(QueryClient);
  private teamRepo = inject(TeamRepo);
  private teamQuery = inject(TeamQuery);
  private currentUserQuery = inject(CurrentUserQuery);

  readonly keys = {
    create: ['team', 'create'],
  };

  create(workspaceId: string) {
    return mutationOptions({
      mutationKey: this.keys.create,
      mutationFn: (req: CreateTeamRequest) =>
        this.teamRepo.createTeam(workspaceId, req),
      onSuccess: () => {
        this.queryClient.invalidateQueries({
          queryKey: this.teamQuery.keys.workspaceTeams(workspaceId),
        });
        this.queryClient.invalidateQueries({
          queryKey: this.currentUserQuery.keys.myTeams(workspaceId),
        });
      },
    });
  }
}
