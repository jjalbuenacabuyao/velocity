import { inject, Injectable } from '@angular/core';
import { PriorityLevelQueries, StatusQueries } from '@core/queries';

@Injectable({
  providedIn: 'root',
})
export class Queries {
  private readonly priorityLevelQueries = inject(PriorityLevelQueries);
  private readonly statusQueries = inject(StatusQueries);

  priorityLevelsQuery(projectId: number) {
    return this.priorityLevelQueries.byProjectId(projectId);
  }

  statusesQuery(projectId: number) {
    return this.statusQueries.byProjectId(projectId);
  }
}
