import { inject, Injectable } from '@angular/core';
import { ProjectMutations } from '@core/mutations';
import { PriorityLevelQueries, StatusQueries } from '@core/queries';
import { PriorityLevelRepo } from '@core/services/priority-level-repo';
import { StatusRepo } from '@core/services/status-repo';
import {
  CreatePriorityLevelRequest,
  CreateStatusRequest,
  UpdatePriorityLevelRequest,
  UpdateStatusRequest,
} from '@core/types';
import { mutationOptions, QueryClient } from '@tanstack/angular-query-experimental';

@Injectable({
  providedIn: 'root',
})
export class Mutations {
  private readonly queryClient = inject(QueryClient);
  private readonly projectMutations = inject(ProjectMutations);
  private readonly priorityLevelRepo = inject(PriorityLevelRepo);
  private readonly priorityLevelQueries = inject(PriorityLevelQueries);
  private readonly statusQueries = inject(StatusQueries);
  private readonly statusRepo = inject(StatusRepo);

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
          queryKey: this.statusQueries.keys.byProjectId(request.projectId),
        }),
    });
  }

  updateStatusMutation(id: number, projectId: number, request: UpdateStatusRequest) {
    return mutationOptions({
      mutationFn: () => this.statusRepo.updateStatus(id, projectId, request),
      onSettled: () =>
        this.queryClient.invalidateQueries({
          queryKey: this.statusQueries.keys.byProjectId(projectId),
        }),
    });
  }

  deleteStatusMutation(id: number, projectId: number) {
    return mutationOptions({
      mutationFn: () => this.statusRepo.deleteStatus(id, projectId),
      onSettled: () =>
        this.queryClient.invalidateQueries({
          queryKey: this.statusQueries.keys.byProjectId(projectId),
        }),
    });
  }

  updateProjectDefaultsMutation(projectId: number) {
    return this.projectMutations.updateDefaults(projectId);
  }
}
