import { inject, Service } from '@angular/core';
import { TeamRepo } from '@core/api/team-repo';
import { CreateTeamRequest, Team, UpdateTeamRequest } from '@_shared/types';
import { mutationOptions, QueryClient } from '@tanstack/angular-query';
import { TeamQuery } from '@core/queries/team-query';
import { CurrentUserQuery } from '@core/queries';
import { invalidateFavorites } from '@core/queries/favorite-query';
import { apiErrorMessage } from '@_shared/utils';
import { toast } from '@spartan-ng/brain/sonner';

@Service()
export class TeamMutation {
  private queryClient = inject(QueryClient);
  private teamRepo = inject(TeamRepo);
  private teamQuery = inject(TeamQuery);
  private currentUserQuery = inject(CurrentUserQuery);

  readonly keys = {
    create: ['team', 'create'],
    update: ['team', 'update'],
    delete: ['team', 'delete'],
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

  update(workspaceId: string, teamId: string) {
    return mutationOptions({
      mutationKey: this.keys.update,
      mutationFn: (req: UpdateTeamRequest) =>
        this.teamRepo.updateTeam(workspaceId, teamId, req),
      onMutate: async (req: UpdateTeamRequest) => {
        const listKeys = this.teamListKeys(workspaceId);
        const teamKey = this.teamQuery.keys.team(teamId);

        await Promise.all(
          [...listKeys, teamKey].map((queryKey) =>
            this.queryClient.cancelQueries({ queryKey }),
          ),
        );

        const previous = {
          lists: listKeys.map(
            (queryKey) =>
              [
                queryKey,
                this.queryClient.getQueryData<Team[]>(queryKey),
              ] as const,
          ),
          team: this.queryClient.getQueryData<Team>(teamKey),
        };

        for (const [queryKey] of previous.lists) {
          this.queryClient.setQueryData<Team[]>(queryKey, (teams) =>
            teams?.map((team) =>
              team.id === teamId ? { ...team, ...req } : team,
            ),
          );
        }

        this.queryClient.setQueryData<Team>(
          teamKey,
          (team) => team && { ...team, ...req },
        );

        return previous;
      },
      onError: (error, _req, previous) => {
        toast.error('Couldn’t save the team', {
          description: apiErrorMessage(error),
        });
        for (const [queryKey, data] of previous?.lists ?? []) {
          this.queryClient.setQueryData(queryKey, data);
        }

        if (previous) {
          this.queryClient.setQueryData(
            this.teamQuery.keys.team(teamId),
            previous.team,
          );
        }
      },
      onSuccess: (team) => {
        this.queryClient.setQueryData<Team>(
          this.teamQuery.keys.team(teamId),
          team,
        );
      },
      onSettled: (_team, error, { name }) => {
        for (const queryKey of this.teamListKeys(workspaceId)) {
          this.queryClient.invalidateQueries({ queryKey });
        }
        if (name !== undefined) {
          invalidateFavorites(this.queryClient, workspaceId);
        }

        if (error) {
          this.queryClient.invalidateQueries({
            queryKey: this.teamQuery.keys.team(teamId),
          });
        }
      },
    });
  }

  delete(workspaceId: string) {
    return mutationOptions({
      mutationKey: this.keys.delete,
      mutationFn: (teamId: string) =>
        this.teamRepo.deleteTeam(workspaceId, teamId),
      onMutate: async (teamId: string) => {
        const listKeys = this.teamListKeys(workspaceId);

        await Promise.all(
          listKeys.map((queryKey) =>
            this.queryClient.cancelQueries({ queryKey }),
          ),
        );

        const previous = listKeys.map(
          (queryKey) =>
            [
              queryKey,
              this.queryClient.getQueryData<Team[]>(queryKey),
            ] as const,
        );

        for (const [queryKey] of previous) {
          this.queryClient.setQueryData<Team[]>(queryKey, (teams) =>
            teams?.filter((team) => team.id !== teamId),
          );
        }

        return previous;
      },
      onError: (_error, _teamId, previous) => {
        for (const [queryKey, data] of previous ?? []) {
          this.queryClient.setQueryData(queryKey, data);
        }
      },
      onSettled: () => {
        for (const queryKey of this.teamListKeys(workspaceId)) {
          this.queryClient.invalidateQueries({ queryKey });
        }
        this.queryClient.invalidateQueries({ queryKey: ['issue'] });
        invalidateFavorites(this.queryClient, workspaceId);
      },
    });
  }

  private teamListKeys(workspaceId: string) {
    return [
      this.teamQuery.keys.workspaceTeams(workspaceId),
      this.currentUserQuery.keys.myTeams(workspaceId),
    ];
  }
}
