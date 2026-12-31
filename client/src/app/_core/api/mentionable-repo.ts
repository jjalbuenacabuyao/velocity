import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { Mentionable, MentionScope } from '@_shared/types';

@Service()
export class MentionableRepo {
  private http = inject(HttpClient);

  getMentionables({ workspaceId, type, id }: MentionScope) {
    return lastValueFrom(
      this.http.get<Mentionable[]>(
        `/api/workspaces/${workspaceId}/${type}s/${id}/mentionables`,
      ),
    );
  }
}
