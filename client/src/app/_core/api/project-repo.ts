import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import {
  CreateProjectRequest,
  Project,
  TeamProject,
  UpdateProjectRequest,
} from '@_shared/types';

@Service()
export class ProjectRepo {
  private http = inject(HttpClient);

  getProjectById(workspaceId: string, projectId: string) {
    return lastValueFrom(
      this.http.get<Project>(
        `/api/workspaces/${workspaceId}/projects/${projectId}`,
      ),
    );
  }

  getWorkspaceProjects(workspaceId: string) {
    return lastValueFrom(
      this.http.get<Project[]>(`/api/workspaces/${workspaceId}/projects`),
    );
  }

  getTeamProjects(workspaceId: string, teamId: string) {
    return lastValueFrom(
      this.http.get<Project[]>(
        `/api/workspaces/${workspaceId}/teams/${teamId}/projects`,
      ),
    );
  }

  // Only for callers that render the progress — the counts cost a per-project
  // aggregate on the server.
  getTeamProjectsWithProgress(workspaceId: string, teamId: string) {
    return lastValueFrom(
      this.http.get<TeamProject[]>(
        `/api/workspaces/${workspaceId}/teams/${teamId}/projects/progress`,
      ),
    );
  }

  createProject(workspaceId: string, req: CreateProjectRequest) {
    return lastValueFrom(
      this.http.post<Project>(`/api/workspaces/${workspaceId}/projects`, req),
    );
  }

  updateProject(
    workspaceId: string,
    projectId: string,
    req: UpdateProjectRequest,
  ) {
    return lastValueFrom(
      this.http.patch<Project>(
        `/api/workspaces/${workspaceId}/projects/${projectId}`,
        req,
      ),
    );
  }

  deleteProject(workspaceId: string, projectId: string) {
    return lastValueFrom(
      this.http.delete(`/api/workspaces/${workspaceId}/projects/${projectId}`),
    );
  }
}
