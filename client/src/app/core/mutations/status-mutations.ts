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

  create(workspaceId: number) {
    return mutationOptions({
      mutationKey: ['statuses', 'create', workspaceId],
      mutationFn: (req: CreateStatusRequest) => this.statusRepo.createStatus(req),
      onSuccess: () => this.invalidateStatusQuery(workspaceId),
    });
  }

  update(workspaceId: number) {
    return mutationOptions({
      mutationKey: ['statuses', 'update', workspaceId],
      mutationFn: ({ id, req }: { id: number; req: UpdateStatusRequest }) =>
        this.statusRepo.updateStatus(id, workspaceId, req),
      onSuccess: () => this.invalidateStatusQuery(workspaceId),
    });
  }

  delete(workspaceId: number) {
    return mutationOptions({
      mutationKey: ['statuses', 'delete', workspaceId],
      mutationFn: (statusId: number) => this.statusRepo.deleteStatus(statusId, workspaceId),
      onSuccess: () => this.invalidateStatusQuery(workspaceId),
    });
  }

  private invalidateStatusQuery(workspaceId: number) {
    return this.queryClient.invalidateQueries({
      queryKey: this.statusQueries.keys.byWorkspaceId(workspaceId),
    });
  }
}
