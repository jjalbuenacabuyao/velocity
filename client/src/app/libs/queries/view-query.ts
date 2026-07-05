import { inject, Service } from '@angular/core';
import { queryOptions } from '@tanstack/angular-query-experimental';
import { ViewRepo } from '../api/view-repo';
import { ViewType } from '../types';
import { STALE_TIME } from '../config';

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
  };

  getTeamViews(workspaceId: string, teamId: string, type: ViewType) {
    return queryOptions({
      queryKey: this.keys.teamViews(workspaceId, teamId, type),
      queryFn: () => this.viewRepo.getTeamViews(workspaceId, teamId, type),
      staleTime: STALE_TIME,
    });
  }
}
