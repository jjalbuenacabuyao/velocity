import { inject, Service } from '@angular/core';
import { StatusRepo } from '@core/api/status-repo';
import {
  MutationFunctionContext,
  mutationOptions,
} from '@tanstack/angular-query';
import { CreateStatusRequest, Status, UpdateStatusRequest } from '@_shared/types';
import { StatusQuery } from '@core/queries';
import { apiErrorMessage } from '@_shared/utils';
import { toast } from '@spartan-ng/brain/sonner';

@Service()
export class StatusMutation {
  private statusRepo = inject(StatusRepo);
  private statusQuery = inject(StatusQuery);

  readonly keys = {
    create: ['status', 'create'],
    update: (statusId: string) => ['status', 'update', statusId],
    delete: (statusId: string) => ['status', 'delete', statusId],
  };

  create(workspaceId: string) {
    return mutationOptions({
      mutationKey: this.keys.create,
      mutationFn: (req: CreateStatusRequest) =>
        this.statusRepo.createStatus(workspaceId, req),
      onSuccess: (data, vars, onMutateResult, context) => {
        this.invalidateWorkspaceStatusQuery(workspaceId, context);
      },
      onError: (error) => {
        toast.error(apiErrorMessage(error));
      },
    });
  }

  update(workspaceId: string, statusId: string) {
    return mutationOptions({
      mutationKey: this.keys.update(statusId),
      mutationFn: (req: UpdateStatusRequest) =>
        this.statusRepo.updateStatus(workspaceId, statusId, req),
      onMutate: (updateStatusReq, context) => {
        const workspaceStatusKey =
          this.statusQuery.keys.workspaceStatuses(workspaceId);
        const prevStatus = context.client.getQueryData(workspaceStatusKey);

        context.client.setQueryData(workspaceStatusKey, (old: Status[]) => {
          const updatedStatuses = old.map((s) => {
            if (s.id === statusId) {
              return {
                ...s,
                ...updateStatusReq,
              };
            }

            return s;
          });
          return updatedStatuses;
        });

        return { prevStatus };
      },
      onError: (err, vars, onMutateResult, context) => {
        toast.error(apiErrorMessage(err));
        this.undoOptimisticUpdate(
          workspaceId,
          context,
          onMutateResult?.prevStatus,
        );
      },
      onSettled: (data, error, variables, onMutateResult, context) => {
        this.invalidateWorkspaceStatusQuery(workspaceId, context);
      },
    });
  }

  reorder(workspaceId: string) {
    return mutationOptions({
      mutationFn: (vars: { id: string; order: string }) =>
        this.statusRepo.updateStatus(workspaceId, vars.id, {
          order: vars.order,
        }),
      onMutate: (vars, context) => {
        const workspaceStatusKey =
          this.statusQuery.keys.workspaceStatuses(workspaceId);
        const prevStatus = context.client.getQueryData(workspaceStatusKey);

        context.client.setQueryData(workspaceStatusKey, (old: Status[]) =>
          old.map((s) => (s.id === vars.id ? { ...s, order: vars.order } : s)),
        );

        return { prevStatus };
      },
      onError: (err, vars, onMutateResult, context) => {
        toast.error(apiErrorMessage(err));
        this.undoOptimisticUpdate(
          workspaceId,
          context,
          onMutateResult?.prevStatus,
        );
      },
      onSettled: (data, error, variables, onMutateResult, context) => {
        this.invalidateWorkspaceStatusQuery(workspaceId, context);
      },
    });
  }

  delete(workspaceId: string, statusId: string) {
    return mutationOptions({
      mutationKey: this.keys.delete(statusId),
      mutationFn: () => this.statusRepo.deleteStatus(workspaceId, statusId),
      onMutate: (vars, context) => {
        const workspaceStatusKey =
          this.statusQuery.keys.workspaceStatuses(workspaceId);
        const prevStatus = context.client.getQueryData(workspaceStatusKey);

        context.client.setQueryData(workspaceStatusKey, (old: Status[]) =>
          old.filter((s) => s.id !== statusId),
        );

        return { prevStatus };
      },
      onError: (error, vars, onMutateResult, context) => {
        this.undoOptimisticUpdate(
          workspaceId,
          context,
          onMutateResult?.prevStatus,
        );
        // Here rather than on the dialog, which is gone by now: the status was
        // already taken out of the list.
        toast.error(apiErrorMessage(error));
      },
      onSettled: (data, error, variables, onMutateResult, context) => {
        this.invalidateWorkspaceStatusQuery(workspaceId, context);
      },
    });
  }

  private undoOptimisticUpdate(
    workspaceId: string,
    context: MutationFunctionContext,
    prevValue: unknown,
  ) {
    context.client.setQueryData(
      this.getWorkspaceStatusKey(workspaceId),
      prevValue,
    );
  }

  private invalidateWorkspaceStatusQuery(
    workspaceId: string,
    context: MutationFunctionContext,
  ) {
    context.client.invalidateQueries({
      queryKey: this.getWorkspaceStatusKey(workspaceId),
    });
  }

  private getWorkspaceStatusKey(workspaceId: string) {
    return this.statusQuery.keys.workspaceStatuses(workspaceId);
  }
}
