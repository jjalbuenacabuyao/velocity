import { inject, Service } from '@angular/core';
import { StatusRepo } from '../api/status-repo';
import { mutationOptions, QueryClient } from '@tanstack/angular-query-experimental';
import { CreateStatusRequest } from '../types';
import { StatusQuery } from '../queries';

@Service()
export class StatusMutation {
  private statusRepo = inject(StatusRepo);
  private statusQuery = inject(StatusQuery);
  private queryClient = inject(QueryClient);

  readonly keys = {
    create: ['status', 'create'],
  };

  create(workspaceId: string) {
    return mutationOptions({
      mutationKey: this.keys.create,
      mutationFn: (req: CreateStatusRequest) => this.statusRepo.createStatus(workspaceId, req),
      onSuccess: () => {
        this.queryClient.invalidateQueries({
          queryKey: this.statusQuery.keys.workspaceStatuses(workspaceId),
        });
      },
    });
  }
}
