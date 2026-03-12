import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { CreateProjectRequest, MinimalProject, User } from '../types';
import { lastValueFrom } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class ProjectRepo {
  private readonly http = inject(HttpClient);

  getProjectmembers(projectId: number) {
    return lastValueFrom(this.http.get<User[]>(`/api/projects/${projectId}/members`));
  }

  createProject(request: CreateProjectRequest) {
    return lastValueFrom(this.http.post<MinimalProject>('/api/projects', request));
  }
}
