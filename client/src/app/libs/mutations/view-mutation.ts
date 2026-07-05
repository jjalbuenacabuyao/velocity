import { inject, Service } from '@angular/core';
import { mutationOptions } from '@tanstack/angular-query-experimental';
import { ViewRepo } from '../api/view-repo';
import {
  CreateViewRequest,
  UpdateViewRequest,
  View,
  ViewType,
} from '../types';
import { ViewQuery } from '../queries';

@Service()
export class ViewMutation {
  private viewRepo = inject(ViewRepo);
  private viewQuery = inject(ViewQuery);

  readonly keys = {
    create: ['view', 'create'],
    update: (viewId: string) => ['view', 'update', viewId],
    delete: (viewId: string) => ['view', 'delete', viewId],
  };

  create(workspaceId: string, teamId: string, type: ViewType) {
    return mutationOptions({
      mutationKey: this.keys.create,
      mutationFn: (req: CreateViewRequest) =>
        this.viewRepo.createView(workspaceId, teamId, req),
      onMutate: (vars, context) => {
        const teamViewsKey = this.getTeamViewsQueryKey(
          workspaceId,
          teamId,
          type,
        );
        const prev = context.client.getQueryData(teamViewsKey);

        return { prev };
      },
      onSuccess: (data, vars, onMutationResult, context) => {
        const teamViewsKey = this.getTeamViewsQueryKey(
          workspaceId,
          teamId,
          type,
        );

        context.client.setQueryData(teamViewsKey, (old: View[]) => [
          ...old,
          data,
        ]);
      },
      onError: (error, vars, onMutationResult, context) => {
        context.client.setQueryData(
          this.getTeamViewsQueryKey(workspaceId, teamId, type),
          onMutationResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.getTeamViewsQueryKey(workspaceId, teamId, type),
        });
      },
    });
  }

  update(workspaceId: string, teamId: string, type: ViewType, viewId: string) {
    return mutationOptions({
      mutationKey: this.keys.update(viewId),
      mutationFn: (req: UpdateViewRequest) =>
        this.viewRepo.updateView(workspaceId, teamId, viewId, req),
      onMutate: (vars, context) => {
        const teamViewsKey = this.getTeamViewsQueryKey(
          workspaceId,
          teamId,
          type,
        );
        const prev = context.client.getQueryData(teamViewsKey);

        context.client.setQueryData(teamViewsKey, (old: View[]) => {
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
        context.client.setQueryData(
          this.getTeamViewsQueryKey(workspaceId, teamId, type),
          onMutateResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.getTeamViewsQueryKey(workspaceId, teamId, type),
        });
      },
    });
  }

  delete(workspaceId: string, teamId: string, type: ViewType, viewId: string) {
    return mutationOptions({
      mutationKey: this.keys.delete(viewId),
      mutationFn: () => this.viewRepo.deleteView(workspaceId, teamId, viewId),
      onMutate: (vars, context) => {
        const teamViewsKey = this.getTeamViewsQueryKey(
          workspaceId,
          teamId,
          type,
        );
        const prev = context.client.getQueryData(teamViewsKey);

        context.client.setQueryData(teamViewsKey, (old: View[]) => {
          return old.filter((view) => view.id !== viewId);
        });

        return { prev };
      },
      onError: (error, vars, onMutateResult, context) => {
        context.client.setQueryData(
          this.getTeamViewsQueryKey(workspaceId, teamId, type),
          onMutateResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.getTeamViewsQueryKey(workspaceId, teamId, type),
        });
      },
    });
  }

  private getTeamViewsQueryKey(
    workspaceId: string,
    teamId: string,
    type: ViewType,
  ) {
    return this.viewQuery.keys.teamViews(workspaceId, teamId, type);
  }
}
