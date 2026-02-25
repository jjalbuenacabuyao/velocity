import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { MinimalWorkspace, Workspace } from '../types';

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

  getWorkspaceById(id: number, isMinimal = false) {
    return lastValueFrom(this.http.get<Workspace | MinimalWorkspace>(`/api/workspaces/${id}`, {
      params: {
        isMinimal
      }
    }));
  }

  createWorkspace(name: string, description: string, members: number[]) {
    return lastValueFrom(
      this.http.post<Workspace>('/api/workspaces', {
        name,
        description,
        members
      })
    )
  }
}
