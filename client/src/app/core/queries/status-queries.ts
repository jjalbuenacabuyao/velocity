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
    byProjectId: (projectId: number) => ['statuses', projectId] as const,
  };

  byProjectId(projectId: number) {
    return queryOptions({
      queryKey: this.keys.byProjectId(projectId),
      queryFn: () => this.statusRepo.getStatusesByProjectId(projectId),
      staleTime: this.staleTime,
    });
  }
}
