import { inject, Service } from '@angular/core';
import { queryOptions } from '@tanstack/angular-query';
import { TrashRepo } from '@core/api/trash-repo';

@Service()
export class TrashQuery {
  private readonly trashRepo = inject(TrashRepo);

  readonly keys = {
    trash: (workspaceId: string) => ['trash', workspaceId],
  };

  getTrash(workspaceId: string) {
    return queryOptions({
      queryKey: this.keys.trash(workspaceId),
      queryFn: () => this.trashRepo.getTrash(workspaceId),
      // Others delete and restore too, and nothing tells this browser.
      staleTime: 0,
    });
  }
}
