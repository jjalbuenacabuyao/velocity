import { inject, Injectable } from '@angular/core';
import { TeamRepo } from '@core/services';

@Injectable({
  providedIn: 'root',
})
export class TeamQueries {
  private readonly teamRepo = inject(TeamRepo);
  private readonly staleTime = 5 * 60 * 1000;

  readonly keys = {
    byWorkspaceId: (workspaceId: number) => ['teams', workspaceId] as const,
  };

  byWorkspaceId(workspaceId: number) {
    return {
      queryKey: this.keys.byWorkspaceId(workspaceId),
      queryFn: () => this.teamRepo.getTeamsByWorkspaceId(workspaceId),
      staleTime: this.staleTime,
    };
  }
}
