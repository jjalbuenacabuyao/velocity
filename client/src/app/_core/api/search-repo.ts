import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { SearchResult } from '@_shared/types';

@Service()
export class SearchRepo {
  private readonly http = inject(HttpClient);

  search(workspaceId: string, search: string) {
    return lastValueFrom(
      this.http.get<SearchResult[]>(`/api/workspaces/${workspaceId}/search`, {
        params: { search },
      }),
    );
  }
}
