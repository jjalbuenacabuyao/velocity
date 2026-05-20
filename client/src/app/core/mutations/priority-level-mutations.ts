import { inject, Injectable } from '@angular/core';
import { PriorityLevelQueries } from '@core/queries';
import { PriorityLevelRepo } from '@core/services';
import { CreatePriorityLevelRequest, UpdatePriorityLevelRequest } from '@core/types';
import { mutationOptions, QueryClient } from '@tanstack/angular-query-experimental';

@Injectable({
  providedIn: 'root',
})
export class PriorityLevelMutations {
  private readonly priorityLevelRepo = inject(PriorityLevelRepo);
  private readonly priorityLevelQueries = inject(PriorityLevelQueries);
  private readonly queryClient = inject(QueryClient);

  create(workspaceId: number) {
    return mutationOptions({
      mutationKey: ['priority-levels', 'create', workspaceId],
      mutationFn: (req: CreatePriorityLevelRequest) =>
        this.priorityLevelRepo.createPriorityLevel(req),
      onSuccess: () => this.invalidatePriorityLevelsQuery(workspaceId),
    });
  }

  update(workspaceId: number) {
    return mutationOptions({
      mutationKey: ['priority-levels', 'update', workspaceId],
      mutationFn: ({ id, req }: { id: number; req: UpdatePriorityLevelRequest }) =>
        this.priorityLevelRepo.updatePriorityLevel(id, workspaceId, req),
      onSuccess: () => this.invalidatePriorityLevelsQuery(workspaceId),
    });
  }

  delete(workspaceId: number) {
    return mutationOptions({
      mutationKey: ['priority-levels', 'delete', workspaceId],
      mutationFn: (priorityLevelId: number) =>
        this.priorityLevelRepo.deletePriorityLevel(priorityLevelId, workspaceId),
      onSuccess: () => this.invalidatePriorityLevelsQuery(workspaceId),
    });
  }

  private invalidatePriorityLevelsQuery(workspaceId: number) {
    return this.queryClient.invalidateQueries({
      queryKey: this.priorityLevelQueries.keys.byWorkspaceId(workspaceId),
    });
  }
}
