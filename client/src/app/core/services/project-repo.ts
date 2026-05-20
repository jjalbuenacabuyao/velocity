import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { apiUrl } from '@core/config/app-config';
import { CreateProjectRequest, MinimalProject } from '../types';
import { lastValueFrom } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class ProjectRepo {
  private readonly http = inject(HttpClient);

  createProject(request: CreateProjectRequest) {
    return lastValueFrom(this.http.post<MinimalProject>(apiUrl('/api/projects'), request));
  }
}
