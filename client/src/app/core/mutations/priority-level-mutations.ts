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

  create(projectId: number) {
    return mutationOptions({
      mutationKey: ['priority-levels', 'create', projectId],
      mutationFn: (req: CreatePriorityLevelRequest) =>
        this.priorityLevelRepo.createPriorityLevel(req),
      onSuccess: () => this.invalidatePriorityLevelsQuery(projectId),
    });
  }

  update(projectId: number) {
    return mutationOptions({
      mutationKey: ['priority-levels', 'update', projectId],
      mutationFn: ({ id, req }: { id: number; req: UpdatePriorityLevelRequest }) =>
        this.priorityLevelRepo.updatePriorityLevel(id, projectId, req),
      onSuccess: () => this.invalidatePriorityLevelsQuery(projectId),
    });
  }

  delete(projectId: number) {
    return mutationOptions({
      mutationKey: ['priority-levels', 'delete', projectId],
      mutationFn: (priorityLevelId: number) =>
        this.priorityLevelRepo.deletePriorityLevel(priorityLevelId, projectId),
      onSuccess: () => this.invalidatePriorityLevelsQuery(projectId),
    });
  }

  private invalidatePriorityLevelsQuery(projectId: number) {
    return this.queryClient.invalidateQueries({
      queryKey: this.priorityLevelQueries.keys.byProjectId(projectId),
    });
  }
}
