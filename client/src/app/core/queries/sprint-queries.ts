import { inject, Injectable } from '@angular/core';
import { SprintRepo } from '@core/services';
import { queryOptions } from '@tanstack/angular-query-experimental';

@Injectable({
  providedIn: 'root',
})
export class SprintQueries {
  private readonly sprintRepo = inject(SprintRepo);
  private readonly staleTime = 5 * 60 * 1000;

  readonly keys = {
    byId: (workspaceId: number, sprintId: number) => ['sprints', workspaceId, sprintId] as const,
    byWorkspaceId: (workspaceId: number) => ['sprints', workspaceId] as const,
  };

  byId(workspaceId: number, sprintId: number) {
    return queryOptions({
      queryKey: this.keys.byId(workspaceId, sprintId),
      queryFn: () => this.sprintRepo.getSprintById(sprintId, workspaceId),
      staleTime: this.staleTime,
    });
  }

  byWorkspaceId(workspaceId: number) {
    return queryOptions({
      queryKey: this.keys.byWorkspaceId(workspaceId),
      queryFn: () => this.sprintRepo.getSprintsByWorkspaceId(workspaceId),
      staleTime: this.staleTime,
    });
  }
}
