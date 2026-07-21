import { inject, Service } from '@angular/core';
import { TagRepo } from '@core/api/tag-repo';
import { queryOptions } from '@tanstack/angular-query-experimental';
import { STALE_TIME } from '@core/config';

@Service()
export class TagQuery {
  private tagRepo = inject(TagRepo);

  readonly keys = {
    workspaceTags: (workspaceId: string) => ['workspaces', workspaceId, 'tags'],
  };

  getWorkspaceTags(workspaceId: string) {
    return queryOptions({
      queryKey: this.keys.workspaceTags(workspaceId),
      queryFn: () => this.tagRepo.getWorkspaceTags(workspaceId),
      staleTime: STALE_TIME,
    });
  }
}
