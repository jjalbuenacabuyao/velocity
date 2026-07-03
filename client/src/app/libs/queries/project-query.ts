import { inject, Service } from '@angular/core';
import { ProjectRepo } from '../api/project-repo';
import { queryOptions } from '@tanstack/angular-query-experimental';
import { STALE_TIME } from '../config';

@Service()
export class ProjectQuery {
  private projectRepo = inject(ProjectRepo);

  readonly keys = {
    workspaceProjects: (workspaceId: string) => [
      'workspaces',
      workspaceId,
      'projects',
    ],
  };

  getWorkspaceProjects(workspaceId: string) {
    return queryOptions({
      queryKey: this.keys.workspaceProjects(workspaceId),
      queryFn: () => this.projectRepo.getWorkspaceProjects(workspaceId),
      staleTime: STALE_TIME,
    });
  }
}
