import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { CreateTagRequest, Tag, UpdateTagRequest } from '@_shared/types';

@Service()
export class TagRepo {
  private http = inject(HttpClient);

  getWorkspaceTags(workspaceId: string) {
    return lastValueFrom(
      this.http.get<Tag[]>(`/api/workspaces/${workspaceId}/tags`),
    );
  }

  createTag(workspaceId: string, req: CreateTagRequest) {
    return lastValueFrom(
      this.http.post<Tag>(`/api/workspaces/${workspaceId}/tags`, req),
    );
  }

  updateTag(workspaceId: string, tagId: string, req: UpdateTagRequest) {
    return lastValueFrom(
      this.http.patch<Tag>(`/api/workspaces/${workspaceId}/tags/${tagId}`, req),
    );
  }

  deleteTag(workspaceId: string, tagId: string) {
    return lastValueFrom(
      this.http.delete(`/api/workspaces/${workspaceId}/tags/${tagId}`),
    );
  }
}
