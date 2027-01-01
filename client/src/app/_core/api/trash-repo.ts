import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { TrashedItem, TrashListItem } from '@_shared/types';

@Service()
export class TrashRepo {
  private readonly http = inject(HttpClient);

  getTrash(workspaceId: string) {
    return lastValueFrom(
      this.http.get<TrashListItem[]>(`/api/workspaces/${workspaceId}/trash`),
    );
  }

  restore(workspaceId: string, itemId: string) {
    return lastValueFrom(
      this.http.post<TrashedItem>(
        `/api/workspaces/${workspaceId}/trash/${itemId}/restore`,
        {},
      ),
    );
  }

  deleteForever(workspaceId: string, itemId: string) {
    return lastValueFrom(
      this.http.delete(`/api/workspaces/${workspaceId}/trash/${itemId}`),
    );
  }
}
