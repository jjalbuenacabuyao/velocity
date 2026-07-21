import { inject, Injectable } from '@angular/core';
import { WorkspaceRepo } from '@core/api/workspace-repo';
import {
  mutationOptions,
  QueryClient,
} from '@tanstack/angular-query-experimental';
import { CreateWorkspaceRequest } from '@_shared/types';
import { CurrentUserQuery } from '@core/queries';

@Injectable({
  providedIn: 'root',
})
export class WorkspaceMutation {
  private queryClient = inject(QueryClient);
  private workspaceRepo = inject(WorkspaceRepo);
  private currentUserQuery = inject(CurrentUserQuery);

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

  delete() {
    return mutationOptions({
      mutationKey: ['workspace', 'delete'],
      mutationFn: (workspaceId: string) =>
        this.workspaceRepo.deleteWorkspace(workspaceId),
      onSuccess: () =>
        this.queryClient.invalidateQueries({
          queryKey: this.currentUserQuery.keys.myWorkspaces,
        }),
    });
  }
}
