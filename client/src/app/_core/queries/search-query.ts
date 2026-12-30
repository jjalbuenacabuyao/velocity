import { inject, Service } from '@angular/core';
import { keepPreviousData, queryOptions } from '@tanstack/angular-query';
import { SearchRepo } from '@core/api/search-repo';

@Service()
export class SearchQuery {
  private readonly searchRepo = inject(SearchRepo);

  readonly keys = {
    results: (workspaceId: string, term: string) => [
      'workspaces',
      workspaceId,
      'search',
      term,
    ],
  };

  search(workspaceId: string, term: string) {
    return queryOptions({
      queryKey: this.keys.results(workspaceId, term),
      queryFn: () => this.searchRepo.search(workspaceId, term),
      placeholderData: keepPreviousData,
    });
  }
}
