import { inject, Injectable } from '@angular/core';
import { PriorityLevelRepo } from '@core/services';
import { queryOptions } from '@tanstack/angular-query-experimental';

@Injectable({
  providedIn: 'root',
})
export class PriorityLevelQueries {
  private readonly priorityLevelRepo = inject(PriorityLevelRepo);
  private readonly staleTime = 5 * 60 * 1000;

  readonly keys = {
    byWorkspaceId: (workspaceId: number) =>
      ['priority-levels', 'by-workspace', workspaceId] as const,
  };

  byWorkspaceId(workspaceId: number) {
    return queryOptions({
      queryKey: this.keys.byWorkspaceId(workspaceId),
      queryFn: () => this.priorityLevelRepo.getPriorityLevelsByWorkspaceId(workspaceId),
      staleTime: this.staleTime,
    });
  }
}
