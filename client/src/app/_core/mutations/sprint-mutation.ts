import { TrashMutation } from './trash-mutation';
import { inject, Service } from '@angular/core';
import { SprintRepo } from '@core/api/sprint-repo';
import { mutationOptions } from '@tanstack/angular-query';
import {
  CreateSprintRequest,
  FinishSprintRequest,
  Sprint,
  UpdateSprintRequest,
} from '@_shared/types';
import { ActivityQuery, SprintQuery } from '@core/queries';
import { invalidateFavorites } from '@core/queries/favorite-query';
import { invalidateReports } from '@core/queries/report-query';

@Service()
export class SprintMutation {
  private readonly trash = inject(TrashMutation);
  private sprintRepo = inject(SprintRepo);
  private sprintQuery = inject(SprintQuery);
  private activityQuery = inject(ActivityQuery);

  readonly keys = {
    create: ['sprint', 'create'],
    update: (sprintId: string) => ['sprint', 'update', sprintId],
    delete: (sprintId: string) => ['sprint', 'delete', sprintId],
    finish: ['sprint', 'finish'],
  };

  create(workspaceId: string, teamId: string) {
    return mutationOptions({
      mutationKey: this.keys.create,
      mutationFn: (req: CreateSprintRequest) =>
        this.sprintRepo.createSprint(workspaceId, teamId, req),
      onMutate: (vars, context) => {
        const teamSprintsKey = this.getTeamSprintsQueryKey(workspaceId, teamId);
        const prev = context.client.getQueryData(teamSprintsKey);

        return { prev };
      },
      onSuccess: (data, vars, onMutationResult, context) => {
        const teamSprintsKey = this.getTeamSprintsQueryKey(workspaceId, teamId);

        context.client.setQueryData(
          teamSprintsKey,
          (old?: Sprint[]) => old && [...old, data],
        );
      },
      onError: (error, vars, onMutationResult, context) => {
        context.client.setQueryData(
          this.getTeamSprintsQueryKey(workspaceId, teamId),
          onMutationResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.getTeamSprintsQueryKey(workspaceId, teamId),
        });
      },
    });
  }

  update(workspaceId: string, teamId: string, sprintId: string) {
    return mutationOptions({
      mutationKey: this.keys.update(sprintId),
      mutationFn: (req: UpdateSprintRequest) =>
        this.sprintRepo.updateSprint(workspaceId, teamId, sprintId, req),
      onMutate: (vars, context) => {
        const teamSprintsKey = this.getTeamSprintsQueryKey(workspaceId, teamId);
        const prev = context.client.getQueryData(teamSprintsKey);

        context.client.setQueryData(teamSprintsKey, (old?: Sprint[]) => {
          const updated = old?.map((s) => {
            if (s.id !== sprintId) return s;

            return {
              ...s,
              ...vars,
            };
          });
          return updated;
        });

        return { prev };
      },
      onError: (error, vars, onMutateResult, context) => {
        context.client.setQueryData(
          this.getTeamSprintsQueryKey(workspaceId, teamId),
          onMutateResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.getTeamSprintsQueryKey(workspaceId, teamId),
        });
        context.client.invalidateQueries({
          queryKey: this.activityQuery.keys.activities({
            type: 'sprint',
            id: sprintId,
          }),
        });
        if (vars.title !== undefined) {
          invalidateFavorites(context.client, workspaceId);
        }
        if (vars.sprintStatusId !== undefined) {
          invalidateReports(context.client);
        }
      },
    });
  }

  delete(workspaceId: string, teamId: string, sprintId: string) {
    return mutationOptions({
      mutationKey: this.keys.delete(sprintId),
      mutationFn: () =>
        this.sprintRepo.deleteSprint(workspaceId, teamId, sprintId),
      onSuccess: () => this.trash.announce(workspaceId, 'sprint', sprintId),
      onMutate: (vars, context) => {
        const teamSprintsKey = this.getTeamSprintsQueryKey(workspaceId, teamId);
        const prev = context.client.getQueryData(teamSprintsKey);

        context.client.setQueryData(teamSprintsKey, (old?: Sprint[]) =>
          old?.filter((s) => s.id !== sprintId),
        );

        return { prev };
      },
      onError: (error, vars, onMutateResult, context) => {
        context.client.setQueryData(
          this.getTeamSprintsQueryKey(workspaceId, teamId),
          onMutateResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.getTeamSprintsQueryKey(workspaceId, teamId),
        });
        context.client.invalidateQueries({ queryKey: ['issue'] });
        invalidateFavorites(context.client, workspaceId);
      },
    });
  }

  finish(workspaceId: string, teamId: string) {
    const teamSprintsKey = this.getTeamSprintsQueryKey(workspaceId, teamId);

    return mutationOptions({
      mutationKey: this.keys.finish,
      mutationFn: ({
        sprintId,
        ...req
      }: FinishSprintRequest & { sprintId: string }) =>
        this.sprintRepo.finishSprint(workspaceId, teamId, sprintId, req),
      onSuccess: ({ sprint }, vars, onMutateResult, context) => {
        context.client.setQueryData(teamSprintsKey, (old?: Sprint[]) =>
          old?.map((s) => (s.id === sprint.id ? sprint : s)),
        );
      },
      onSettled: (data, error, { sprintId }, onMutateResult, context) => {
        context.client.invalidateQueries({ queryKey: teamSprintsKey });
        context.client.invalidateQueries({
          queryKey: this.activityQuery.keys.activities({
            type: 'sprint',
            id: sprintId,
          }),
        });
        context.client.invalidateQueries({ queryKey: ['issue'] });
      },
    });
  }

  private getTeamSprintsQueryKey(workspaceId: string, teamId: string) {
    return this.sprintQuery.keys.teamSprints(workspaceId, teamId);
  }
}
