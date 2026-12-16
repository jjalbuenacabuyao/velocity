import { inject, Service } from '@angular/core';
import { queryOptions } from '@tanstack/angular-query-experimental';
import { ViewRepo } from '@core/api/view-repo';
import { ViewType } from '@_shared/types';
import { STALE_TIME } from '@core/config';

@Service()
export class ViewQuery {
  private viewRepo = inject(ViewRepo);

  readonly keys = {
    teamViews: (workspaceId: string, teamId: string, type: ViewType) => [
      'workspaces',
      workspaceId,
      'teams',
      teamId,
      'views',
      type,
    ],
    myViews: (workspaceId: string, type: ViewType) => [
      'workspaces',
      workspaceId,
      'my-views',
      type,
    ],
  };

  getTeamViews(workspaceId: string, teamId: string, type: ViewType) {
    return queryOptions({
      queryKey: this.keys.teamViews(workspaceId, teamId, type),
      queryFn: () => this.viewRepo.getTeamViews(workspaceId, teamId, type),
      staleTime: STALE_TIME,
    });
  }

  getMyViews(workspaceId: string, type: ViewType) {
    return queryOptions({
      queryKey: this.keys.myViews(workspaceId, type),
      queryFn: () => this.viewRepo.getMyViews(workspaceId, type),
      staleTime: STALE_TIME,
    });
  }
}
