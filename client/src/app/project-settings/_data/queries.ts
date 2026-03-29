import { inject, Injectable } from '@angular/core';
import { PriorityLevelRepo } from '@core/services';
import { queryOptions } from '@tanstack/angular-query-experimental';
import { QueryKeys } from '../_store/query-keys';

@Injectable({
  providedIn: 'root',
})
export class Queries {
  private readonly priorityLevelRepo = inject(PriorityLevelRepo);
  private readonly querykeys = inject(QueryKeys);

  private readonly staleTime = 5 * 60 * 1000;

  priorityLevelsQuery(projectId: number) {
    return queryOptions({
      queryKey: this.querykeys.plQueryKey(),
      queryFn: () => this.priorityLevelRepo.getPriorityLevelsByProjectId(projectId),
      staleTime: this.staleTime,
    });
  }
}
