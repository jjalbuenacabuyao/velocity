import { inject, Service } from '@angular/core';
import { mutationOptions } from '@tanstack/angular-query';
import { ViewRepo } from '@core/api/view-repo';
import {
  CreateViewRequest,
  UpdateViewRequest,
  View,
  ViewType,
} from '@_shared/types';
import { ViewQuery } from '@core/queries';
import { toast } from '@spartan-ng/brain/sonner';
import { apiErrorMessage } from '@_shared/utils';

@Service()
export class ViewMutation {
  private viewRepo = inject(ViewRepo);
  private viewQuery = inject(ViewQuery);

  readonly keys = {
    create: ['view', 'create'],
    update: (viewId: string) => ['view', 'update', viewId],
    delete: (viewId: string) => ['view', 'delete', viewId],
  };

  create(workspaceId: string, teamId: string | null, type: ViewType) {
    return mutationOptions({
      mutationKey: this.keys.create,
      mutationFn: (req: CreateViewRequest) =>
        teamId === null
          ? this.viewRepo.createMyView(workspaceId, req)
          : this.viewRepo.createView(workspaceId, teamId, req),
      onMutate: (vars, context) => {
        const viewsKey = this.getViewsQueryKey(workspaceId, teamId, type);
        const prev = context.client.getQueryData(viewsKey);

        return { prev };
      },
      onSuccess: (data, vars, onMutationResult, context) => {
        const viewsKey = this.getViewsQueryKey(workspaceId, teamId, type);

        context.client.setQueryData(viewsKey, (old: View[]) => [...old, data]);
      },
      onError: (error, vars, onMutationResult, context) => {
        toast.error(apiErrorMessage(error));
        context.client.setQueryData(
          this.getViewsQueryKey(workspaceId, teamId, type),
          onMutationResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.getViewsQueryKey(workspaceId, teamId, type),
        });
      },
    });
  }

  update(
    workspaceId: string,
    teamId: string | null,
    type: ViewType,
    viewId: string,
  ) {
    return mutationOptions({
      mutationKey: this.keys.update(viewId),
      mutationFn: (req: UpdateViewRequest) =>
        teamId === null
          ? this.viewRepo.updateMyView(workspaceId, viewId, req)
          : this.viewRepo.updateView(workspaceId, teamId, viewId, req),
      onMutate: (vars, context) => {
        const viewsKey = this.getViewsQueryKey(workspaceId, teamId, type);
        const prev = context.client.getQueryData(viewsKey);

        context.client.setQueryData(viewsKey, (old: View[]) => {
          return old.map((view) => {
            if (view.id !== viewId) return view;

            return {
              ...view,
              ...vars,
            };
          });
        });

        return { prev };
      },
      onError: (error, vars, onMutateResult, context) => {
        // The auto-save gets here too, with no button pressed: say what failed.
        toast.error("Couldn't save the view", {
          description: apiErrorMessage(error),
        });
        context.client.setQueryData(
          this.getViewsQueryKey(workspaceId, teamId, type),
          onMutateResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.getViewsQueryKey(workspaceId, teamId, type),
        });
      },
    });
  }

  delete(
    workspaceId: string,
    teamId: string | null,
    type: ViewType,
    viewId: string,
  ) {
    return mutationOptions({
      mutationKey: this.keys.delete(viewId),
      mutationFn: () =>
        teamId === null
          ? this.viewRepo.deleteMyView(workspaceId, viewId)
          : this.viewRepo.deleteView(workspaceId, teamId, viewId),
      onMutate: (vars, context) => {
        const viewsKey = this.getViewsQueryKey(workspaceId, teamId, type);
        const prev = context.client.getQueryData(viewsKey);

        context.client.setQueryData(viewsKey, (old: View[]) => {
          return old.filter((view) => view.id !== viewId);
        });

        return { prev };
      },
      onError: (error, vars, onMutateResult, context) => {
        toast.error(apiErrorMessage(error));
        context.client.setQueryData(
          this.getViewsQueryKey(workspaceId, teamId, type),
          onMutateResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.getViewsQueryKey(workspaceId, teamId, type),
        });
      },
    });
  }

  private getViewsQueryKey(
    workspaceId: string,
    teamId: string | null,
    type: ViewType,
  ) {
    return teamId === null
      ? this.viewQuery.keys.myViews(workspaceId, type)
      : this.viewQuery.keys.teamViews(workspaceId, teamId, type);
  }
}
