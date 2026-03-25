import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { apiUrl } from '@core/config/app-config';
import { lastValueFrom } from 'rxjs';
import { CreateTagRequest, Tag } from '../types';

@Injectable({
  providedIn: 'root',
})
export class TagRepo {
  private readonly http = inject(HttpClient);

  getTagById(id: number, projectId: number) {
    return lastValueFrom(
      this.http.get<Tag>(apiUrl(`/api/tags/${id}`), {
        params: {
          projectId,
        },
      }),
    );
  }

  getTagsByProjectId(projectId: number) {
    return lastValueFrom(
      this.http.get<Tag[]>(apiUrl('/api/tags'), {
        params: {
          projectId,
        },
      }),
    );
  }

  createTag(request: CreateTagRequest) {
    return lastValueFrom(this.http.post<Tag>(apiUrl('/api/tags'), request));
  }
}
