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
    byProjectId: (projectId: number) => ['priority-levels', 'by-project', projectId] as const,
  };

  byProjectId(projectId: number) {
    return queryOptions({
      queryKey: this.keys.byProjectId(projectId),
      queryFn: () => this.priorityLevelRepo.getPriorityLevelsByProjectId(projectId),
      staleTime: this.staleTime,
    });
  }
}
