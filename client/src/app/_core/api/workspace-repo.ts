import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import {
  CreateWorkspaceRequest,
  UpdateWorkspaceRequest,
  Workspace,
} from '@_shared/types';
import { lastValueFrom } from 'rxjs';

@Service()
export class WorkspaceRepo {
  private http = inject(HttpClient);

  getWorkspaceById(workspaceId: string) {
    return lastValueFrom(
      this.http.get<Workspace>(`/api/workspaces/${workspaceId}`),
    );
  }

  createWorkspace(req: CreateWorkspaceRequest) {
    return lastValueFrom(this.http.post<Workspace>('/api/workspaces', req));
  }

  updateWorkspace(workspaceId: string, req: UpdateWorkspaceRequest) {
    return lastValueFrom(
      this.http.patch<Workspace>(`/api/workspaces/${workspaceId}`, req),
    );
  }

  deleteWorkspace(workspaceId: string) {
    return lastValueFrom(this.http.delete(`/api/workspaces/${workspaceId}`));
  }
}
