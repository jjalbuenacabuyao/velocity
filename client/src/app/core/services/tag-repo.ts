import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { CreateTagRequest, Tag } from '../types';

@Injectable({
  providedIn: 'root',
})
export class TagRepo {
  private readonly http = inject(HttpClient);

  getTagById(id: number, projectId: number) {
    return lastValueFrom(
      this.http.get<Tag>(`/api/tags/${id}`, {
        params: {
          projectId,
        },
      }),
    );
  }

  getTagsByProjectName(projectName: string) {
    return lastValueFrom(
      this.http.get<Tag[]>('/api/tags', {
        params: {
          projectName,
        },
      }),
    );
  }

  createTag(request: CreateTagRequest) {
    return lastValueFrom(this.http.post<Tag>('/api/tags', request));
  }
}
