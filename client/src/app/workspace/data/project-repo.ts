import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { CreateProjectRequest, Project } from '../../core/types';
import { lastValueFrom } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class ProjectRepo {
  private readonly http = inject(HttpClient);

  createProject(request: CreateProjectRequest) {
    return lastValueFrom(
      this.http.post<Project>('/api/projects', request)
    )
  }
}
