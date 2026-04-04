import { inject, Injectable } from '@angular/core';
import { StatusQueries } from '@core/queries';
import { StatusRepo } from '@core/services';
import { CreateStatusRequest, UpdateStatusRequest } from '@core/types';
import { mutationOptions, QueryClient } from '@tanstack/angular-query-experimental';

@Injectable({
  providedIn: 'root',
})
export class StatusMutations {
  private readonly statusRepo = inject(StatusRepo);
  private readonly statusQueries = inject(StatusQueries);
  private readonly queryClient = inject(QueryClient);

  create(projectId: number) {
    return mutationOptions({
      mutationKey: ['statuses', 'create', projectId],
      mutationFn: (req: CreateStatusRequest) => this.statusRepo.createStatus(req),
      onSuccess: () => this.invalidateStatusQuery(projectId),
    });
  }

  update(projectId: number) {
    return mutationOptions({
      mutationKey: ['statuses', 'update', projectId],
      mutationFn: ({ id, req }: { id: number; req: UpdateStatusRequest }) =>
        this.statusRepo.updateStatus(id, projectId, req),
      onSuccess: () => this.invalidateStatusQuery(projectId),
    });
  }

  delete(projectId: number) {
    return mutationOptions({
      mutationKey: ['statuses', 'delete', projectId],
      mutationFn: (statusId: number) => this.statusRepo.deleteStatus(statusId, projectId),
      onSuccess: () => this.invalidateStatusQuery(projectId),
    });
  }

  private invalidateStatusQuery(projectId: number) {
    return this.queryClient.invalidateQueries({
      queryKey: this.statusQueries.keys.byProjectId(projectId),
    });
  }
}
