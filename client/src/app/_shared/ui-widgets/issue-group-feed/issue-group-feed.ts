import { computed, Directive, inject, input } from '@angular/core';
import { injectInfiniteQuery } from '@tanstack/angular-query';
import { IssueQuery } from '@core/queries';
import { IssueListQueryParams } from '@core/queries/issue-query';
import { Issue, IssueQueryFilter, IssueQueryFilterField } from '@_shared/types';
import {
  IssueSortDirection,
  IssueSortField,
} from '../../../teams/team-issues/team-issues-view-settings/issue-view-settings';

export type IssueListScope =
  | { kind: 'team'; teamId: string }
  | { kind: 'project'; projectId: string }
  | { kind: 'me' };

@Directive({
  selector: '[velIssueGroupFeed]',
  exportAs: 'issueGroupFeed',
})
export class IssueGroupFeed {
  readonly workspaceId = input<string>('');
  readonly feedScope = input<IssueListScope | undefined>(undefined);
  readonly filters = input<IssueQueryFilter[]>([]);
  readonly search = input<string>('');
  readonly sortField = input<IssueSortField>('created');
  readonly sortDirection = input<IssueSortDirection>('asc');
  readonly groupField = input<IssueQueryFilterField | undefined>(undefined);
  readonly groupValue = input<string | undefined>(undefined);
  readonly feedKey = input<string | undefined>(undefined);
  readonly resolvedFeedKey = computed(
    () => this.feedKey() ?? this.groupValue(),
  );
  readonly limit = input<number>(50);
  readonly viewMode = input<string>('list');
  readonly subGrouping = input<string>('none');
  readonly subIssues = input(false);
  readonly unscheduled = input(false);

  private readonly issueQueryService = inject(IssueQuery);

  private readonly params = computed<IssueListQueryParams>(() => ({
    filters: this.filters(),
    search: this.search(),
    sortField: this.sortField(),
    sortDirection: this.sortDirection(),
    groupField: this.groupField(),
    groupValue: this.groupValue(),
    limit: this.limit(),
    viewMode: this.viewMode(),
    subGrouping: this.subGrouping(),
    subIssues: this.subIssues(),
    unscheduled: this.unscheduled(),
  }));

  readonly query = injectInfiniteQuery(() => {
    const feedScope = this.feedScope();
    const workspaceId = this.workspaceId();
    const params = this.params();

    if (!feedScope || !workspaceId) {
      return {
        ...this.issueQueryService.teamIssuesPage('', '', params),
        enabled: false,
      };
    }

    switch (feedScope.kind) {
      case 'team':
        return this.issueQueryService.teamIssuesPage(
          workspaceId,
          feedScope.teamId,
          params,
        );
      case 'project':
        return this.issueQueryService.projectIssuesPage(
          workspaceId,
          feedScope.projectId,
          params,
        );
      case 'me':
        return this.issueQueryService.myIssuesPage(workspaceId, params);
    }
  });

  readonly issues = computed<Issue[]>(
    () => this.query.data()?.pages.flatMap((page) => page.items) ?? [],
  );
  readonly hasNextPage = computed(() => this.query.hasNextPage());
  readonly isFetchingNextPage = computed(() => this.query.isFetchingNextPage());
  readonly isPending = computed(() => this.query.isPending());
  readonly isFetching = computed(() => this.query.isFetching());
  readonly isPlaceholderData = computed(() => this.query.isPlaceholderData());
  // The first page failed. A later page that fails keeps the issues already
  // loaded on screen, so it is not an error for the view as a whole.
  readonly hasError = computed(
    () => this.query.isError() && this.query.data() === undefined,
  );

  loadMore() {
    if (this.hasNextPage() && !this.isFetchingNextPage()) {
      this.query.fetchNextPage();
    }
  }

  retry() {
    void this.query.refetch();
  }
}
