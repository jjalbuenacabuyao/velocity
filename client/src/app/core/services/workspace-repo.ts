import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { MinimalWorkspace, User, Workspace } from '../types';

@Injectable({
  providedIn: 'root',
})
export class WorkspaceRepo {
  private readonly http = inject(HttpClient);

  getMyWorkspaces() {
    return lastValueFrom(
      this.http.get<MinimalWorkspace[]>('/api/workspaces')
    )
  }

  getWorkspaceById(id: number) {
    return lastValueFrom(this.http.get<Workspace>(`/api/workspaces/${id}`));
  }

  getWorkspaceMembers(workspaceId: number) {
    return lastValueFrom(this.http.get<User[]>(`/api/workspaces/${workspaceId}/members`));
  }

  addWorkspaceMember(workspaceId: number, memberId: number) {
    return lastValueFrom(
      this.http.post<User>(`/api/workspaces/${workspaceId}/members`, {
        memberId,
      }),
    );
  }

  createWorkspace(name: string, description: string, members: number[]) {
    return lastValueFrom(
      this.http.post<MinimalWorkspace>('/api/workspaces', {
        name,
        description,
        members
      })
    )
  }
}
