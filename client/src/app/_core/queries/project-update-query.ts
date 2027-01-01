import { inject, Service } from '@angular/core';
import { queryOptions } from '@tanstack/angular-query';
import { ProjectUpdateRepo } from '@core/api/project-update-repo';
import { STALE_TIME } from '@core/config';

@Service()
export class ProjectUpdateQuery {
  private readonly projectUpdateRepo = inject(ProjectUpdateRepo);

  // Not under the workspace's projects, whose lists are searched for a project
  // to show before it is fetched.
  readonly keys = {
    projectUpdates: (workspaceId: string, projectId: string) => [
      'workspaces',
      workspaceId,
      'project-updates',
      projectId,
    ],
  };

  getProjectUpdates(workspaceId: string, projectId: string) {
    return queryOptions({
      queryKey: this.keys.projectUpdates(workspaceId, projectId),
      queryFn: () =>
        this.projectUpdateRepo.getProjectUpdates(workspaceId, projectId),
      staleTime: STALE_TIME,
    });
  }
}
