import { inject, Injectable } from '@angular/core';
import { PriorityLevelQueries } from '@core/queries';
import { WorkspaceStore } from '@core/store';
import { PriorityLevelRepo } from '@core/services/priority-level-repo';
import { ProjectRepo } from '@core/services/project-repo';
import { StatusRepo } from '@core/services/status-repo';
import {
  CreatePriorityLevelRequest,
  CreateStatusRequest,
  Workspace,
  UpdateProjectDefaultsRequest,
  UpdatePriorityLevelRequest,
  UpdateStatusRequest,
} from '@core/types';
import { mutationOptions, QueryClient } from '@tanstack/angular-query-experimental';
import { QueryKeys } from '../_store/query-keys';

@Injectable({
  providedIn: 'root',
})
export class Mutations {
  private readonly queryClient = inject(QueryClient);
  private readonly projectRepo = inject(ProjectRepo);
  private readonly priorityLevelRepo = inject(PriorityLevelRepo);
  private readonly priorityLevelQueries = inject(PriorityLevelQueries);
  private readonly statusRepo = inject(StatusRepo);
  private readonly workspaceStore = inject(WorkspaceStore);
  private readonly queryKeys = inject(QueryKeys);

  createPriorityLevelMutation(request: CreatePriorityLevelRequest) {
    return mutationOptions({
      mutationFn: () => this.priorityLevelRepo.createPriorityLevel(request),
      onSettled: () =>
        this.queryClient.invalidateQueries({
          queryKey: this.priorityLevelQueries.keys.byProjectId(request.projectId),
        }),
    });
  }

  updatePriorityLevelMutation(id: number, projectId: number, request: UpdatePriorityLevelRequest) {
    return mutationOptions({
      mutationFn: () => this.priorityLevelRepo.updatePriorityLevel(id, projectId, request),
      onSettled: () =>
        this.queryClient.invalidateQueries({
          queryKey: this.priorityLevelQueries.keys.byProjectId(projectId),
        }),
    });
  }

  deletePriorityLevelMutation(id: number, projectId: number) {
    return mutationOptions({
      mutationFn: () => this.priorityLevelRepo.deletePriorityLevel(id, projectId),
      onSettled: () =>
        this.queryClient.invalidateQueries({
          queryKey: this.priorityLevelQueries.keys.byProjectId(projectId),
        }),
    });
  }

  createStatusMutation(request: CreateStatusRequest) {
    return mutationOptions({
      mutationFn: () => this.statusRepo.createStatus(request),
      onSettled: () =>
        this.queryClient.invalidateQueries({
          queryKey: this.queryKeys.statusQueryKey(),
        }),
    });
  }

  updateStatusMutation(id: number, projectId: number, request: UpdateStatusRequest) {
    return mutationOptions({
      mutationFn: () => this.statusRepo.updateStatus(id, projectId, request),
      onSettled: () =>
        this.queryClient.invalidateQueries({
          queryKey: this.queryKeys.statusQueryKey(),
        }),
    });
  }

  deleteStatusMutation(id: number, projectId: number) {
    return mutationOptions({
      mutationFn: () => this.statusRepo.deleteStatus(id, projectId),
      onSettled: () =>
        this.queryClient.invalidateQueries({
          queryKey: this.queryKeys.statusQueryKey(),
        }),
    });
  }

  updateProjectDefaultsMutation(projectId: number) {
    return mutationOptions({
      mutationFn: (nextRequest: UpdateProjectDefaultsRequest) =>
        this.projectRepo.updateProjectDefaults(projectId, nextRequest),
      onSuccess: (project) => {
        this.workspaceStore.updateWorkspaceProject(project);

        const workspace = this.workspaceStore.workspace();
        if (!workspace) return;

        this.queryClient.setQueryData<Workspace>(['workspace', workspace.id], (currentWorkspace) =>
          currentWorkspace
            ? {
                ...currentWorkspace,
                projects: currentWorkspace.projects.map((currentProject) =>
                  currentProject.id === project.id ? project : currentProject,
                ),
              }
            : currentWorkspace,
        );
      },
    });
  }
}
