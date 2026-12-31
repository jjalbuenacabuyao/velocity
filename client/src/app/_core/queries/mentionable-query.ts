import { inject, Service } from '@angular/core';
import { queryOptions } from '@tanstack/angular-query';
import { MentionableRepo } from '@core/api/mentionable-repo';
import { STALE_TIME } from '@core/config';
import { MentionScope } from '@_shared/types';

@Service()
export class MentionableQuery {
  private mentionableRepo = inject(MentionableRepo);

  readonly keys = {
    mentionables: ({ workspaceId, type, id }: MentionScope) => [
      'workspaces',
      workspaceId,
      'mentionables',
      type,
      id,
    ],
  };

  getMentionables(scope: MentionScope) {
    return queryOptions({
      queryKey: this.keys.mentionables(scope),
      queryFn: () => this.mentionableRepo.getMentionables(scope),
      staleTime: STALE_TIME,
    });
  }
}
