import { inject, Injectable } from '@angular/core';
import { WorkspaceRepo } from '@core/api/workspace-repo';
import {
  mutationOptions,
  QueryClient,
} from '@tanstack/angular-query';
import {
  CreateWorkspaceRequest,
  UpdateWorkspaceRequest,
  Workspace,
} from '@_shared/types';
import { CurrentUserQuery, WorkspaceQuery } from '@core/queries';
import { toast } from '@spartan-ng/brain/sonner';
import { apiErrorMessage } from '@_shared/utils';

@Injectable({
  providedIn: 'root',
})
export class WorkspaceMutation {
  private queryClient = inject(QueryClient);
  private workspaceRepo = inject(WorkspaceRepo);
  private currentUserQuery = inject(CurrentUserQuery);
  private workspaceQuery = inject(WorkspaceQuery);

  create() {
    return mutationOptions({
      mutationKey: ['workspace', 'create'],
      mutationFn: (req: CreateWorkspaceRequest) =>
        this.workspaceRepo.createWorkspace(req),
      onSuccess: () =>
        this.queryClient.invalidateQueries({
          queryKey: this.currentUserQuery.keys.myWorkspaces,
        }),
    });
  }

  update(workspaceId: string) {
    const queryKey = this.workspaceQuery.keys.workspace(workspaceId);

    return mutationOptions({
      mutationKey: ['workspace', 'update'],
      mutationFn: (req: UpdateWorkspaceRequest) =>
        this.workspaceRepo.updateWorkspace(workspaceId, req),
      // Everything else in the workspace is keyed under this one, hence exact.
      onMutate: async (req: UpdateWorkspaceRequest) => {
        await this.queryClient.cancelQueries({ queryKey, exact: true });
        const previous = this.queryClient.getQueryData<Workspace>(queryKey);
        this.queryClient.setQueryData<Workspace>(
          queryKey,
          (workspace) => workspace && { ...workspace, ...req },
        );

        return { previous };
      },
      onError: (error, _req, context) => {
        toast.error(apiErrorMessage(error));
        this.queryClient.setQueryData(queryKey, context?.previous);
      },
      onSettled: () => {
        this.queryClient.invalidateQueries({ queryKey, exact: true });
        this.queryClient.invalidateQueries({
          queryKey: this.currentUserQuery.keys.myWorkspaces,
        });
      },
    });
  }

  delete() {
    return mutationOptions({
      mutationKey: ['workspace', 'delete'],
      mutationFn: (workspaceId: string) =>
        this.workspaceRepo.deleteWorkspace(workspaceId),
      onSuccess: () =>
        this.queryClient.invalidateQueries({
          queryKey: this.currentUserQuery.keys.myWorkspaces,
        }),
      onError: (error) => {
        toast.error(apiErrorMessage(error));
      },
    });
  }
}
