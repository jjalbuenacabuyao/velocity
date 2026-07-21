import { inject, Service } from '@angular/core';
import { ProjectRepo } from '@core/api/project-repo';
import {
  queryOptions,
  QueryClient,
} from '@tanstack/angular-query-experimental';
import { retryExceptClientErrors, STALE_TIME } from '@core/config';
import { Project } from '@_shared/types';

@Service()
export class ProjectQuery {
  private projectRepo = inject(ProjectRepo);
  private queryClient = inject(QueryClient);

  readonly keys = {
    workspaceProjects: (workspaceId: string) => [
      'workspaces',
      workspaceId,
      'projects',
    ],
    project: (workspaceId: string, projectId: string) => [
      'workspaces',
      workspaceId,
      'projects',
      projectId,
    ],
    teamProjects: (workspaceId: string, teamId: string) => [
      'workspaces',
      workspaceId,
      'projects',
      'teams',
      teamId,
    ],
    teamProjectsWithProgress: (workspaceId: string, teamId: string) => [
      'workspaces',
      workspaceId,
      'projects',
      'teams',
      teamId,
      'progress',
    ],
  };

  getProjectById(workspaceId: string, projectId: string) {
    return queryOptions({
      queryKey: this.keys.project(workspaceId, projectId),
      queryFn: () => this.projectRepo.getProjectById(workspaceId, projectId),
      retry: retryExceptClientErrors,
      staleTime: STALE_TIME,
      initialData: () =>
        this.seedFromProjectLists(workspaceId, projectId)?.project,
      initialDataUpdatedAt: () =>
        this.seedFromProjectLists(workspaceId, projectId)?.updatedAt,
    });
  }

  private seedFromProjectLists(workspaceId: string, projectId: string) {
    const lists = this.queryClient.getQueriesData<Project[]>({
      queryKey: this.keys.workspaceProjects(workspaceId),
    });

    for (const [queryKey, data] of lists) {
      // The prefix also matches this very query, whose data is a lone Project.
      if (!Array.isArray(data)) continue;

      const project = data.find((project) => project.id === projectId);
      if (!project) continue;

      return {
        project,
        updatedAt: this.queryClient.getQueryState(queryKey)?.dataUpdatedAt,
      };
    }

    return undefined;
  }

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
