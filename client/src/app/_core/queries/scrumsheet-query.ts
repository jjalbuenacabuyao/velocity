import { inject, Service } from '@angular/core';
import { queryOptions } from '@tanstack/angular-query';
import { ScrumsheetRepo } from '@core/api/scrumsheet-repo';
import { retryExceptClientErrors, STALE_TIME } from '@core/config';

@Service()
export class ScrumsheetQuery {
  private readonly scrumsheetRepo = inject(ScrumsheetRepo);

  readonly keys = {
    owners: (workspaceId: string) => [
      'workspaces',
      workspaceId,
      'scrumsheet-owners',
    ],
    sheet: (workspaceId: string, userId: string) => [
      'workspaces',
      workspaceId,
      'scrumsheets',
      userId,
    ],
    tasks: (workspaceId: string, userId: string, from: string, to: string) => [
      ...this.keys.sheet(workspaceId, userId),
      from,
      to,
    ],
  };

  getOwners(workspaceId: string) {
    return queryOptions({
      queryKey: this.keys.owners(workspaceId),
      queryFn: () => this.scrumsheetRepo.getOwners(workspaceId),
      staleTime: STALE_TIME,
    });
  }

  /** The tasks under way between two moments, each an ISO date and time. */
  getTasks(workspaceId: string, userId: string, from: string, to: string) {
    return queryOptions({
      queryKey: this.keys.tasks(workspaceId, userId, from, to),
      queryFn: () =>
        this.scrumsheetRepo.getTasks(workspaceId, userId, from, to),
      retry: retryExceptClientErrors,
      staleTime: STALE_TIME,
      // Another person's tasks must not stand in for this one's.
      placeholderData: (previous, previousQuery) =>
        previousQuery?.queryKey[3] === userId ? previous : undefined,
    });
  }
}
