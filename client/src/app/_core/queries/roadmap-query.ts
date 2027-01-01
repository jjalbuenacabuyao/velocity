import { inject, Service } from '@angular/core';
import { QueryClient, queryOptions } from '@tanstack/angular-query';
import { RoadmapRepo } from '@core/api/roadmap-repo';
import { STALE_TIME } from '@core/config';

// Under "issue", as whatever changes an issue may change how far a project has
// come.
const roadmapKey = ['issue', 'roadmap'];

/** For whatever changes a project, its updates or its milestones. */
export function invalidateRoadmap(client: QueryClient) {
  client.invalidateQueries({ queryKey: roadmapKey });
}

@Service()
export class RoadmapQuery {
  private readonly roadmapRepo = inject(RoadmapRepo);

  readonly keys = {
    roadmap: (workspaceId: string) => [...roadmapKey, workspaceId],
  };

  getRoadmap(workspaceId: string) {
    return queryOptions({
      queryKey: this.keys.roadmap(workspaceId),
      queryFn: () => this.roadmapRepo.getRoadmap(workspaceId),
      staleTime: STALE_TIME,
    });
  }
}
