import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { CreateSprintRequest, Sprint, UpdateSprintRequest } from '../types';

@Service()
export class SprintRepo {
  private http = inject(HttpClient);

  getWorkspaceSprints(workspaceId: string) {
    return lastValueFrom(
      this.http.get<Sprint[]>(`/api/workspaces/${workspaceId}/sprints`),
    );
  }

  createSprint(workspaceId: string, req: CreateSprintRequest) {
    return lastValueFrom(
      this.http.post<Sprint>(`/api/workspaces/${workspaceId}/sprints`, req),
    );
  }

  updateSprint(workspaceId: string, sprintId: string, req: UpdateSprintRequest) {
    return lastValueFrom(
      this.http.patch<Sprint>(
        `/api/workspaces/${workspaceId}/sprints/${sprintId}`,
        req,
      ),
    );
  }

  deleteSprint(workspaceId: string, sprintId: string) {
    return lastValueFrom(
      this.http.delete(`/api/workspaces/${workspaceId}/sprints/${sprintId}`),
    );
  }
}
