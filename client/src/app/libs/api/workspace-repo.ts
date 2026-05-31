import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { CreateWorkspaceRequest, Workspace } from '../types';
import { lastValueFrom } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class WorkspaceRepo {
  private http = inject(HttpClient);

  createWorkspace(req: CreateWorkspaceRequest) {
    return lastValueFrom(this.http.post<Workspace>('/api/workspaces', req));
  }
}
