import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { Project } from '../types';

@Service()
export class ProjectRepo {
  private http = inject(HttpClient);

  getWorkspaceProjects(workspaceId: string) {
    return lastValueFrom(this.http.get<Project[]>(`api/workspaces/${workspaceId}/projects`));
  }
}
