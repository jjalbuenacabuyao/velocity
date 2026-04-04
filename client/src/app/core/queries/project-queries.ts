import { inject, Injectable } from '@angular/core';
import { ProjectRepo } from '@core/services';
import { queryOptions } from '@tanstack/angular-query-experimental';

@Injectable({
  providedIn: 'root',
})
export class ProjectQueries {
  private readonly projectRepo = inject(ProjectRepo);
  private readonly staleTime = 5 * 60 * 1000;

  readonly keys = {
    membersByProjectId: (projectId: number) => ['project-members', projectId] as const,
    workspaceById: (workspaceId: number) => ['workspace', workspaceId] as const,
  };

  membersByProjectId(projectId: number) {
    return queryOptions({
      queryKey: this.keys.membersByProjectId(projectId),
      queryFn: () => this.projectRepo.getProjectmembers(projectId),
      staleTime: this.staleTime,
    });
  }
}
