import { inject, Injectable } from '@angular/core';
import { PriorityLevelQueries, StatusQueries } from '@core/queries';

@Injectable({
  providedIn: 'root',
})
export class Queries {
  private readonly priorityLevelQueries = inject(PriorityLevelQueries);
  private readonly statusQueries = inject(StatusQueries);

  priorityLevelsQuery(workspaceId: number) {
    return this.priorityLevelQueries.byWorkspaceId(workspaceId);
  }

  statusesQuery(workspaceId: number) {
    return this.statusQueries.byWorkspaceId(workspaceId);
  }
}
