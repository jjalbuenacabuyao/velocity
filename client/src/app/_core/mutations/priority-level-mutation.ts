import { inject, Service } from '@angular/core';
import { PriorityLevelRepo } from '@core/api/priority-level-repo';
import { mutationOptions } from '@tanstack/angular-query';
import {
  CreatePriorityLevelRequest,
  PriorityLevel,
  UpdatePriorityLevelRequest,
} from '@_shared/types';
import { PriorityLevelQuery } from '@core/queries';
import { toast } from '@spartan-ng/brain/sonner';
import { apiErrorMessage } from '@_shared/utils';

@Service()
export class PriorityLevelMutation {
  private priorityLevelRepo = inject(PriorityLevelRepo);
  private prorityLevelQuery = inject(PriorityLevelQuery);

  readonly keys = {
    create: ['priority-level', 'create'],
    update: (plId: string) => ['priority-level', 'update', plId],
    delete: (plId: string) => ['priority-level', 'delete', plId],
  };

  create(workspaceId: string) {
    return mutationOptions({
      mutationKey: this.keys.create,
      mutationFn: (req: CreatePriorityLevelRequest) =>
        this.priorityLevelRepo.createPriorityLevel(workspaceId, req),
      onMutate: (vars, context) => {
        const workspacePlKey = this.getWorkspacePlQueryKey(workspaceId);
        const prev = context.client.getQueryData(workspacePlKey);

        return { prev };
      },
      onSuccess: (data, vars, onMutationResult, context) => {
        const workspacePlKey = this.getWorkspacePlQueryKey(workspaceId);

        context.client.setQueryData(workspacePlKey, (old: PriorityLevel[]) => [
          ...old,
          data,
        ]);
      },
      onError: (error, vars, onMutationResult, context) => {
        toast.error(apiErrorMessage(error));
        context.client.setQueryData(
          this.getWorkspacePlQueryKey(workspaceId),
          onMutationResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.getWorkspacePlQueryKey(workspaceId),
        });
      },
    });
  }

  update(workspaceId: string, plId: string) {
    return mutationOptions({
      mutationKey: this.keys.update(plId),
      mutationFn: (req: UpdatePriorityLevelRequest) =>
        this.priorityLevelRepo.updatePriorityLevel(workspaceId, plId, req),
      onMutate: (vars, context) => {
        const workspacePlKey = this.getWorkspacePlQueryKey(workspaceId);
        const prev = context.client.getQueryData(workspacePlKey);

        context.client.setQueryData(workspacePlKey, (old: PriorityLevel[]) => {
          const updated = old.map((p) => {
            if (p.id !== plId) return p;

            return {
              ...p,
              ...vars,
            };
          });
          return updated;
        });

        return { prev };
      },
      onError: (error, vars, onMutateResult, context) => {
        toast.error(apiErrorMessage(error));
        context.client.setQueryData(
          this.getWorkspacePlQueryKey(workspaceId),
          onMutateResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.getWorkspacePlQueryKey(workspaceId),
        });
      },
    });
  }

  reorder(workspaceId: string) {
    return mutationOptions({
      mutationFn: (vars: { id: string; order: string }) =>
        this.priorityLevelRepo.updatePriorityLevel(workspaceId, vars.id, {
          order: vars.order,
        }),
      onMutate: (vars, context) => {
        const workspacePlKey = this.getWorkspacePlQueryKey(workspaceId);
        const prev = context.client.getQueryData(workspacePlKey);

        context.client.setQueryData(workspacePlKey, (old: PriorityLevel[]) =>
          old.map((p) => (p.id === vars.id ? { ...p, order: vars.order } : p)),
        );

        return { prev };
      },
      onError: (error, vars, onMutateResult, context) => {
        toast.error(apiErrorMessage(error));
        context.client.setQueryData(
          this.getWorkspacePlQueryKey(workspaceId),
          onMutateResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.getWorkspacePlQueryKey(workspaceId),
        });
      },
    });
  }

  delete(workspaceId: string, plId: string) {
    return mutationOptions({
      mutationKey: this.keys.delete(plId),
      mutationFn: () =>
        this.priorityLevelRepo.deletePriorityLevel(workspaceId, plId),
      onMutate: (vars, context) => {
        const workspacePlKey = this.getWorkspacePlQueryKey(workspaceId);
        const prev = context.client.getQueryData(workspacePlKey);

        context.client.setQueryData(workspacePlKey, (old: PriorityLevel[]) => {
          return old.filter((p) => p.id !== plId);
        });

        return { prev };
      },
      onError: (error, vars, onMutateResult, context) => {
        toast.error(apiErrorMessage(error));
        context.client.setQueryData(
          this.getWorkspacePlQueryKey(workspaceId),
          onMutateResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.getWorkspacePlQueryKey(workspaceId),
        });
        context.client.invalidateQueries({ queryKey: ['issue'] });
      },
    });
  }

  private getWorkspacePlQueryKey(workspaceId: string) {
    return this.prorityLevelQuery.keys.workspacePriorityLevels(workspaceId);
  }
}
