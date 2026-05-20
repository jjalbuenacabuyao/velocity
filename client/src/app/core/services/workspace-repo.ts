import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { apiUrl } from '@core/config/app-config';
import { lastValueFrom } from 'rxjs';
import { MinimalWorkspace, UpdateWorkspaceDefaultsRequest, User, Workspace } from '../types';

@Injectable({
  providedIn: 'root',
})
export class WorkspaceRepo {
  private readonly http = inject(HttpClient);

  getMyWorkspaces() {
    return lastValueFrom(this.http.get<MinimalWorkspace[]>(apiUrl('/api/workspaces')));
  }

  getWorkspaceById(id: number) {
    return lastValueFrom(this.http.get<Workspace>(apiUrl(`/api/workspaces/${id}`)));
  }

  getWorkspaceMembers(workspaceId: number) {
    return lastValueFrom(this.http.get<User[]>(apiUrl(`/api/workspaces/${workspaceId}/members`)));
  }

  updateWorkspaceDefaults(workspaceId: number, request: UpdateWorkspaceDefaultsRequest) {
    return lastValueFrom(
      this.http.patch<MinimalWorkspace>(apiUrl(`/api/workspaces/${workspaceId}/defaults`), request),
    );
  }

  addWorkspaceMember(workspaceId: number, memberId: number) {
    return lastValueFrom(
      this.http.post<User>(apiUrl(`/api/workspaces/${workspaceId}/members`), {
        memberId,
      }),
    );
  }

  createWorkspace(name: string, description: string, members: number[]) {
    return lastValueFrom(
      this.http.post<MinimalWorkspace>(apiUrl('/api/workspaces'), {
        name,
        description,
        members,
      }),
    );
  }
}
