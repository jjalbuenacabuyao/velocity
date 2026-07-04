import { inject, Service } from '@angular/core';
import { SprintRepo } from '../api/sprint-repo';
import { mutationOptions } from '@tanstack/angular-query-experimental';
import { CreateSprintRequest, Sprint, UpdateSprintRequest } from '../types';
import { SprintQuery } from '../queries';

@Service()
export class SprintMutation {
  private sprintRepo = inject(SprintRepo);
  private sprintQuery = inject(SprintQuery);

  readonly keys = {
    create: ['sprint', 'create'],
    update: (sprintId: string) => ['sprint', 'update', sprintId],
    delete: (sprintId: string) => ['sprint', 'delete', sprintId],
  };

  create(workspaceId: string) {
    return mutationOptions({
      mutationKey: this.keys.create,
      mutationFn: (req: CreateSprintRequest) =>
        this.sprintRepo.createSprint(workspaceId, req),
      onMutate: (vars, context) => {
        const workspaceSprintsKey = this.getWorkspaceSprintsQueryKey(workspaceId);
        const prev = context.client.getQueryData(workspaceSprintsKey);

        return { prev };
      },
      onSuccess: (data, vars, onMutationResult, context) => {
        const workspaceSprintsKey = this.getWorkspaceSprintsQueryKey(workspaceId);

        context.client.setQueryData(workspaceSprintsKey, (old: Sprint[]) => [
          ...old,
          data,
        ]);
      },
      onError: (error, vars, onMutationResult, context) => {
        context.client.setQueryData(
          this.getWorkspaceSprintsQueryKey(workspaceId),
          onMutationResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.getWorkspaceSprintsQueryKey(workspaceId),
        });
      },
    });
  }

  update(workspaceId: string, sprintId: string) {
    return mutationOptions({
      mutationKey: this.keys.update(sprintId),
      mutationFn: (req: UpdateSprintRequest) =>
        this.sprintRepo.updateSprint(workspaceId, sprintId, req),
      onMutate: (vars, context) => {
        const workspaceSprintsKey = this.getWorkspaceSprintsQueryKey(workspaceId);
        const prev = context.client.getQueryData(workspaceSprintsKey);

        context.client.setQueryData(workspaceSprintsKey, (old: Sprint[]) => {
          const updated = old.map((s) => {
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
          this.getWorkspaceSprintsQueryKey(workspaceId),
          onMutateResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.getWorkspaceSprintsQueryKey(workspaceId),
        });
      },
    });
  }

  delete(workspaceId: string, sprintId: string) {
    return mutationOptions({
      mutationKey: this.keys.delete(sprintId),
      mutationFn: () => this.sprintRepo.deleteSprint(workspaceId, sprintId),
      onMutate: (vars, context) => {
        const workspaceSprintsKey = this.getWorkspaceSprintsQueryKey(workspaceId);
        const prev = context.client.getQueryData(workspaceSprintsKey);

        context.client.setQueryData(workspaceSprintsKey, (old: Sprint[]) => {
          return old.filter((s) => s.id !== sprintId);
        });

        return { prev };
      },
      onError: (error, vars, onMutateResult, context) => {
        context.client.setQueryData(
          this.getWorkspaceSprintsQueryKey(workspaceId),
          onMutateResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.getWorkspaceSprintsQueryKey(workspaceId),
        });
        // Deleting a sprint moves its issues to "No sprint" server-side.
        context.client.invalidateQueries({ queryKey: ['issue'] });
      },
    });
  }

  private getWorkspaceSprintsQueryKey(workspaceId: string) {
    return this.sprintQuery.keys.workspaceSprints(workspaceId);
  }
}
