import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { Tag } from '../types';

@Service()
export class TagRepo {
  private http = inject(HttpClient);

  getWorkspaceTags(workspaceId: string) {
    return lastValueFrom(this.http.get<Tag[]>(`/api/workspaces/${workspaceId}/tags`));
  }
}
