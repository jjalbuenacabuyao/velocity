import { inject, Injectable } from '@angular/core';
import { SprintQueries } from '@core/queries';
import { SprintRepo } from '@core/services';
import { CreateSprintRequest, UpdateSprintRequest } from '@core/types';
import { mutationOptions, QueryClient } from '@tanstack/angular-query-experimental';

@Injectable({
  providedIn: 'root',
})
export class SprintMutations {
  private readonly sprintRepo = inject(SprintRepo);
  private readonly sprintQueries = inject(SprintQueries);
  private readonly queryClient = inject(QueryClient);

  create(workspaceId: number) {
    return mutationOptions({
      mutationKey: ['sprints', 'create', workspaceId],
      mutationFn: (req: CreateSprintRequest) => this.sprintRepo.createSprint(req),
      onSuccess: () => this.invalidateSprintQuery(workspaceId),
    });
  }

  update(workspaceId: number) {
    return mutationOptions({
      mutationKey: ['sprints', 'update', workspaceId],
      mutationFn: ({ id, req }: { id: number; req: UpdateSprintRequest }) =>
        this.sprintRepo.updateSprint(id, workspaceId, req),
      onSuccess: () => this.invalidateSprintQuery(workspaceId),
    });
  }

  delete(workspaceId: number) {
    return mutationOptions({
      mutationKey: ['sprints', 'delete', workspaceId],
      mutationFn: (sprintId: number) => this.sprintRepo.deleteSprint(sprintId, workspaceId),
      onSuccess: () => this.invalidateSprintQuery(workspaceId),
    });
  }

  private invalidateSprintQuery(workspaceId: number) {
    return this.queryClient.invalidateQueries({
      queryKey: this.sprintQueries.keys.byWorkspaceId(workspaceId),
    });
  }
}
