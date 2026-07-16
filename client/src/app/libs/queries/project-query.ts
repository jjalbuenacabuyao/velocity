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
    // Nested under workspaceProjects so create/update/delete mutations, which
    // invalidate the workspaceProjects key, cascade-invalidate this list too.
    teamProjects: (workspaceId: string, teamId: string) => [
      'workspaces',
      workspaceId,
      'projects',
      'teams',
      teamId,
    ],
    // Nested under teamProjects for the same reason — it is the same list, with
    // the issue counts the server computes for it.
    teamProjectsWithProgress: (workspaceId: string, teamId: string) => [
      'workspaces',
      workspaceId,
      'projects',
      'teams',
      teamId,
      'progress',
    ],
  };

  getWorkspaceProjects(workspaceId: string) {
    return queryOptions({
      queryKey: this.keys.workspaceProjects(workspaceId),
      queryFn: () => this.projectRepo.getWorkspaceProjects(workspaceId),
      staleTime: STALE_TIME,
    });
  }

  getTeamProjects(workspaceId: string, teamId: string) {
    return queryOptions({
      queryKey: this.keys.teamProjects(workspaceId, teamId),
      queryFn: () => this.projectRepo.getTeamProjects(workspaceId, teamId),
      staleTime: STALE_TIME,
    });
  }

  getTeamProjectsWithProgress(workspaceId: string, teamId: string) {
    return queryOptions({
      queryKey: this.keys.teamProjectsWithProgress(workspaceId, teamId),
      queryFn: () =>
        this.projectRepo.getTeamProjectsWithProgress(workspaceId, teamId),
      staleTime: STALE_TIME,
    });
  }
}
