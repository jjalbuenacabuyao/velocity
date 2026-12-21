import { inject, Service } from '@angular/core';
import { SprintStatusRepo } from '@core/api/sprint-status-repo';
import {
  MutationFunctionContext,
  mutationOptions,
} from '@tanstack/angular-query';
import {
  CreateSprintStatusRequest,
  SprintStatus,
  UpdateSprintStatusRequest,
} from '@_shared/types';
import { SprintStatusQuery } from '@core/queries';
import { apiErrorMessage } from '@_shared/utils';
import { toast } from '@spartan-ng/brain/sonner';

@Service()
export class SprintStatusMutation {
  private sprintStatusRepo = inject(SprintStatusRepo);
  private sprintStatusQuery = inject(SprintStatusQuery);

  readonly keys = {
    create: ['sprint-status', 'create'],
    update: (sprintStatusId: string) => [
      'sprint-status',
      'update',
      sprintStatusId,
    ],
    delete: (sprintStatusId: string) => [
      'sprint-status',
      'delete',
      sprintStatusId,
    ],
  };

  create(workspaceId: string) {
    return mutationOptions({
      mutationKey: this.keys.create,
      mutationFn: (req: CreateSprintStatusRequest) =>
        this.sprintStatusRepo.createSprintStatus(workspaceId, req),
      onSuccess: (data, vars, onMutateResult, context) => {
        this.invalidateWorkspaceSprintStatusQuery(workspaceId, context);
      },
      onError: (error) => {
        toast.error(apiErrorMessage(error));
      },
    });
  }

  update(workspaceId: string, sprintStatusId: string) {
    return mutationOptions({
      mutationKey: this.keys.update(sprintStatusId),
      mutationFn: (req: UpdateSprintStatusRequest) =>
        this.sprintStatusRepo.updateSprintStatus(
          workspaceId,
          sprintStatusId,
          req,
        ),
      onMutate: (updateSprintStatusReq, context) => {
        const key =
          this.sprintStatusQuery.keys.workspaceSprintStatuses(workspaceId);
        const prevSprintStatus = context.client.getQueryData(key);

        context.client.setQueryData(key, (old: SprintStatus[]) =>
          old.map((s) =>
            s.id === sprintStatusId ? { ...s, ...updateSprintStatusReq } : s,
          ),
        );

        return { prevSprintStatus };
      },
      onError: (err, vars, onMutateResult, context) => {
        toast.error(apiErrorMessage(err));
        this.undoOptimisticUpdate(
          workspaceId,
          context,
          onMutateResult?.prevSprintStatus,
        );
      },
      onSettled: (data, error, variables, onMutateResult, context) => {
        this.invalidateWorkspaceSprintStatusQuery(workspaceId, context);
      },
    });
  }

  reorder(workspaceId: string) {
    return mutationOptions({
      mutationFn: (vars: { id: string; order: string }) =>
        this.sprintStatusRepo.updateSprintStatus(workspaceId, vars.id, {
          order: vars.order,
        }),
      onMutate: (vars, context) => {
        const key =
          this.sprintStatusQuery.keys.workspaceSprintStatuses(workspaceId);
        const prevSprintStatus = context.client.getQueryData(key);

        context.client.setQueryData(key, (old: SprintStatus[]) =>
          old.map((s) => (s.id === vars.id ? { ...s, order: vars.order } : s)),
        );

        return { prevSprintStatus };
      },
      onError: (err, vars, onMutateResult, context) => {
        toast.error(apiErrorMessage(err));
        this.undoOptimisticUpdate(
          workspaceId,
          context,
          onMutateResult?.prevSprintStatus,
        );
      },
      onSettled: (data, error, variables, onMutateResult, context) => {
        this.invalidateWorkspaceSprintStatusQuery(workspaceId, context);
      },
    });
  }

  delete(workspaceId: string, sprintStatusId: string) {
    return mutationOptions({
      mutationKey: this.keys.delete(sprintStatusId),
      mutationFn: () =>
        this.sprintStatusRepo.deleteSprintStatus(workspaceId, sprintStatusId),
      onMutate: (vars, context) => {
        const key =
          this.sprintStatusQuery.keys.workspaceSprintStatuses(workspaceId);
        const prevSprintStatus = context.client.getQueryData(key);

        context.client.setQueryData(key, (old: SprintStatus[]) =>
          old.filter((s) => s.id !== sprintStatusId),
        );

        return { prevSprintStatus };
      },
      onError: (error, vars, onMutateResult, context) => {
        this.undoOptimisticUpdate(
          workspaceId,
          context,
          onMutateResult?.prevSprintStatus,
        );
        // Here rather than on the dialog, which is gone by now: the status was
        // already taken out of the list.
        toast.error(apiErrorMessage(error));
      },
      onSettled: (data, error, variables, onMutateResult, context) => {
        this.invalidateWorkspaceSprintStatusQuery(workspaceId, context);
      },
    });
  }

  private undoOptimisticUpdate(
    workspaceId: string,
    context: MutationFunctionContext,
    prevValue: unknown,
  ) {
    context.client.setQueryData(
      this.getWorkspaceSprintStatusKey(workspaceId),
      prevValue,
    );
  }

  private invalidateWorkspaceSprintStatusQuery(
    workspaceId: string,
    context: MutationFunctionContext,
  ) {
    context.client.invalidateQueries({
      queryKey: this.getWorkspaceSprintStatusKey(workspaceId),
    });
  }

  private getWorkspaceSprintStatusKey(workspaceId: string) {
    return this.sprintStatusQuery.keys.workspaceSprintStatuses(workspaceId);
  }
}
