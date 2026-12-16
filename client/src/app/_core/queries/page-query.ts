import { inject, Service } from '@angular/core';
import { PageRepo } from '@core/api/page-repo';
import {
  queryOptions,
  QueryClient,
} from '@tanstack/angular-query-experimental';
import { retryExceptClientErrors, STALE_TIME } from '@core/config';
import { Page, PageSummary } from '@_shared/types';

@Service()
export class PageQuery {
  private pageRepo = inject(PageRepo);
  private queryClient = inject(QueryClient);

  readonly keys = {
    /** Prefix over every page query in a workspace — for bulk lookups, not
     * for a query of its own. */
    allPages: (workspaceId: string) => ['workspaces', workspaceId, 'pages'],
    workspacePages: (workspaceId: string) => [
      'workspaces',
      workspaceId,
      'pages',
      'workspace',
    ],
    teamPages: (workspaceId: string, teamId: string) => [
      'workspaces',
      workspaceId,
      'pages',
      'teams',
      teamId,
    ],
    page: (workspaceId: string, pageId: string) => [
      'workspaces',
      workspaceId,
      'pages',
      'detail',
      pageId,
    ],
  };

  getWorkspacePages(workspaceId: string) {
    return queryOptions({
      queryKey: this.keys.workspacePages(workspaceId),
      queryFn: () => this.pageRepo.getWorkspacePages(workspaceId),
      staleTime: STALE_TIME,
    });
  }

  getTeamPages(workspaceId: string, teamId: string) {
    return queryOptions({
      queryKey: this.keys.teamPages(workspaceId, teamId),
      queryFn: () => this.pageRepo.getTeamPages(workspaceId, teamId),
      staleTime: STALE_TIME,
    });
  }

  getPageById(workspaceId: string, pageId: string) {
    return queryOptions({
      queryKey: this.keys.page(workspaceId, pageId),
      queryFn: () => this.pageRepo.getPageById(workspaceId, pageId),
      retry: retryExceptClientErrors,
      staleTime: STALE_TIME,
      // The list a page was opened from already carries its title and authors,
      // so the header renders immediately while the body is still in flight.
      // This is placeholder rather than initial data precisely because the
      // body is missing — the query still fetches.
      placeholderData: () => this.seedFromPageLists(workspaceId, pageId),
    });
  }

  private seedFromPageLists(
    workspaceId: string,
    pageId: string,
  ): Page | undefined {
    const lists = this.queryClient.getQueriesData<PageSummary[]>({
      queryKey: this.keys.allPages(workspaceId),
    });

    for (const [, data] of lists) {
      // The prefix also matches the detail queries, whose data is a single
      // page rather than a list.
      if (!Array.isArray(data)) continue;

      const summary = data.find((page) => page.id === pageId);
      if (!summary) continue;

      return { ...summary, workspaceId, content: '' };
    }

    return undefined;
  }
}
