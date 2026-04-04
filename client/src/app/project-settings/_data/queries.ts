import { inject, Injectable } from '@angular/core';
import { PriorityLevelQueries } from '@core/queries';
import { StatusRepo } from '@core/services';
import { queryOptions } from '@tanstack/angular-query-experimental';
import { QueryKeys } from '../_store/query-keys';

@Injectable({
  providedIn: 'root',
})
export class Queries {
  private readonly priorityLevelQueries = inject(PriorityLevelQueries);
  private readonly statusRepo = inject(StatusRepo);
  private readonly querykeys = inject(QueryKeys);

  private readonly staleTime = 5 * 60 * 1000;

  priorityLevelsQuery(projectId: number) {
    return this.priorityLevelQueries.byProjectId(projectId);
  }

  statusesQuery(projectId: number) {
    return queryOptions({
      queryKey: this.querykeys.statusQueryKey(),
      queryFn: () => this.statusRepo.getStatusesByProjectId(projectId),
      staleTime: this.staleTime,
    });
  }
}
