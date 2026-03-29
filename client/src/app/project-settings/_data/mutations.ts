import { inject, Injectable } from '@angular/core';
import { PriorityLevelRepo } from '@core/services/priority-level-repo';
import { CreatePriorityLevelRequest, UpdatePriorityLevelRequest } from '@core/types';
import { mutationOptions, QueryClient } from '@tanstack/angular-query-experimental';
import { QueryKeys } from '../_store/query-keys';

@Injectable({
  providedIn: 'root',
})
export class Mutations {
  private readonly queryClient = inject(QueryClient);
  private readonly priorityLevelRepo = inject(PriorityLevelRepo);
  private readonly queryKeys = inject(QueryKeys);

  createPriorityLevelMutation(request: CreatePriorityLevelRequest) {
    return mutationOptions({
      mutationFn: () => this.priorityLevelRepo.createPriorityLevel(request),
      onSettled: () =>
        this.queryClient.invalidateQueries({
          queryKey: this.queryKeys.plQueryKey(),
        }),
    });
  }

  updatePriorityLevelMutation(id: number, projectId: number, request: UpdatePriorityLevelRequest) {
    return mutationOptions({
      mutationFn: () => this.priorityLevelRepo.updatePriorityLevel(id, projectId, request),
      onSettled: () =>
        this.queryClient.invalidateQueries({
          queryKey: this.queryKeys.plQueryKey(),
        }),
    });
  }

  deletePriorityLevelMutation(id: number, projectId: number) {
    return mutationOptions({
      mutationFn: () => this.priorityLevelRepo.deletePriorityLevel(id, projectId),
      onSettled: () =>
        this.queryClient.invalidateQueries({
          queryKey: this.queryKeys.plQueryKey(),
        }),
    });
  }
}
