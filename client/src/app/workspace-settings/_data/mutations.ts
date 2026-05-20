import { inject, Injectable } from '@angular/core';
import { WorkspaceMutations } from '@core/mutations';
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
  private readonly workspaceMutations = inject(WorkspaceMutations);
  private readonly priorityLevelRepo = inject(PriorityLevelRepo);
  private readonly priorityLevelQueries = inject(PriorityLevelQueries);
  private readonly statusQueries = inject(StatusQueries);
  private readonly statusRepo = inject(StatusRepo);

  createPriorityLevelMutation(request: CreatePriorityLevelRequest) {
    return mutationOptions({
      mutationFn: () => this.priorityLevelRepo.createPriorityLevel(request),
      onSettled: () =>
        this.queryClient.invalidateQueries({
          queryKey: this.priorityLevelQueries.keys.byWorkspaceId(request.workspaceId),
        }),
    });
  }

  updatePriorityLevelMutation(
    id: number,
    workspaceId: number,
    request: UpdatePriorityLevelRequest,
  ) {
    return mutationOptions({
      mutationFn: () => this.priorityLevelRepo.updatePriorityLevel(id, workspaceId, request),
      onSettled: () =>
        this.queryClient.invalidateQueries({
          queryKey: this.priorityLevelQueries.keys.byWorkspaceId(workspaceId),
        }),
    });
  }

  deletePriorityLevelMutation(id: number, workspaceId: number) {
    return mutationOptions({
      mutationFn: () => this.priorityLevelRepo.deletePriorityLevel(id, workspaceId),
      onSettled: () =>
        this.queryClient.invalidateQueries({
          queryKey: this.priorityLevelQueries.keys.byWorkspaceId(workspaceId),
        }),
    });
  }

  createStatusMutation(request: CreateStatusRequest) {
    return mutationOptions({
      mutationFn: () => this.statusRepo.createStatus(request),
      onSettled: () =>
        this.queryClient.invalidateQueries({
          queryKey: this.statusQueries.keys.byWorkspaceId(request.workspaceId),
        }),
    });
  }

  updateStatusMutation(id: number, workspaceId: number, request: UpdateStatusRequest) {
    return mutationOptions({
      mutationFn: () => this.statusRepo.updateStatus(id, workspaceId, request),
      onSettled: () =>
        this.queryClient.invalidateQueries({
          queryKey: this.statusQueries.keys.byWorkspaceId(workspaceId),
        }),
    });
  }

  deleteStatusMutation(id: number, workspaceId: number) {
    return mutationOptions({
      mutationFn: () => this.statusRepo.deleteStatus(id, workspaceId),
      onSettled: () =>
        this.queryClient.invalidateQueries({
          queryKey: this.statusQueries.keys.byWorkspaceId(workspaceId),
        }),
    });
  }

  updateWorkspaceDefaultsMutation(workspaceId: number) {
    return this.workspaceMutations.updateDefaults(workspaceId);
  }
}
