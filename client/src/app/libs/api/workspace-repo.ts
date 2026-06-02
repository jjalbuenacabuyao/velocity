import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { CreateWorkspaceRequest, PriorityLevel, Status, User, Workspace } from '../types';
import { lastValueFrom } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class WorkspaceRepo {
  private http = inject(HttpClient);

  getWorkspacePriotityLevels(workspaceId: string) {
    return lastValueFrom(
      this.http.get<PriorityLevel[]>(`/api/workspaces/${workspaceId}/priority-levels`),
    );
  }

  getWorkspaceStatuses(workspaceId: string) {
    return lastValueFrom(this.http.get<Status[]>(`/api/workspaces/${workspaceId}/statuses`));
  }

  getWorkspaceMembers(workspaceId: string) {
    return lastValueFrom(this.http.get<User[]>(`/api/workspaces/${workspaceId}/members`));
  }

  createWorkspace(req: CreateWorkspaceRequest) {
    return lastValueFrom(this.http.post<Workspace>('/api/workspaces', req));
  }
}
