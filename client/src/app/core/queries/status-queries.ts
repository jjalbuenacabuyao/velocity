import { inject, Injectable } from '@angular/core';
import { StatusRepo } from '@core/services';
import { queryOptions } from '@tanstack/angular-query-experimental';

@Injectable({
  providedIn: 'root',
})
export class StatusQueries {
  private readonly statusRepo = inject(StatusRepo);
  private readonly staleTime = 5 * 60 * 1000;

  readonly keys = {
    byWorkspaceId: (workspaceId: number) => ['statuses', 'by-workspace', workspaceId] as const,
  };

  byWorkspaceId(workspaceId: number) {
    return queryOptions({
      queryKey: this.keys.byWorkspaceId(workspaceId),
      queryFn: () => this.statusRepo.getStatusesByWorkspaceId(workspaceId),
      staleTime: this.staleTime,
    });
  }
}
