import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { ProjectUpdate, SaveProjectUpdateRequest } from '@_shared/types';

@Service()
export class ProjectUpdateRepo {
  private readonly http = inject(HttpClient);

  getProjectUpdates(workspaceId: string, projectId: string) {
    return lastValueFrom(
      this.http.get<ProjectUpdate[]>(this.url(workspaceId, projectId)),
    );
  }

  createUpdate(
    workspaceId: string,
    projectId: string,
    req: SaveProjectUpdateRequest,
  ) {
    return lastValueFrom(
      this.http.post<ProjectUpdate>(this.url(workspaceId, projectId), req),
    );
  }

  updateUpdate(
    workspaceId: string,
    projectId: string,
    updateId: string,
    req: SaveProjectUpdateRequest,
  ) {
    return lastValueFrom(
      this.http.patch<ProjectUpdate>(
        `${this.url(workspaceId, projectId)}/${updateId}`,
        req,
      ),
    );
  }

  deleteUpdate(workspaceId: string, projectId: string, updateId: string) {
    return lastValueFrom(
      this.http.delete<void>(`${this.url(workspaceId, projectId)}/${updateId}`),
    );
  }

  private url(workspaceId: string, projectId: string) {
    return `/api/workspaces/${workspaceId}/projects/${projectId}/updates`;
  }
}
