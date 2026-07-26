import { computed, Directive, inject, input } from '@angular/core';
import { injectInfiniteQuery } from '@tanstack/angular-query-experimental';
import { IssueQuery } from '@core/queries';
import { IssueListQueryParams } from '@core/queries/issue-query';
import { Issue, IssueFilter, IssueFilterField } from '@_shared/types';
import {
  IssueSortDirection,
  IssueSortField,
} from '../../../teams/team-issues/team-issues-view-settings/issue-view-settings';

let nextFeedSession = 0;

export type IssueListScope =
  | { kind: 'team'; teamId: string }
  | { kind: 'project'; projectId: string }
  | { kind: 'me' };

/**
 * Headless data source for one paginated, optionally group-scoped issue feed.
 * A parent view attaches one of these per rendered group bucket (or a single
 * ungrouped instance), each independently keyset-paginated and lazily loaded.
 *
 * This is a directive, not a component: list/table/board render rows
 * completely differently, so only the data-fetching is shared, and a
 * directive attaches to whatever host element the view already needs
 * (crucially, a `<tbody>` in the table view — a component with its own tag
 * placed directly inside `<table>`/`<tbody>` would be foster-parented out of
 * the table by the HTML parser). Consume via a template reference
 * (`<tbody velIssueGroupFeed #feed="issueGroupFeed" ...>`).
 */
@Directive({
  selector: '[velIssueGroupFeed]',
  exportAs: 'issueGroupFeed',
})
export class IssueGroupFeed {
  // Not .required(): injectInfiniteQuery's factory runs once synchronously
  // during construction to seed the initial query, which is BEFORE Angular
  // applies input bindings — reading a required() input at that point throws
  // NG0950 regardless of what the parent eventually binds. Falsy defaults
  // here double as the "not ready yet" signal the factory checks below.
  readonly workspaceId = input<string>('');
  readonly feedScope = input<IssueListScope | undefined>(undefined);
  readonly filters = input<IssueFilter[]>([]);
  readonly search = input<string>('');
  readonly sortField = input<IssueSortField>('created');
  readonly sortDirection = input<IssueSortDirection>('asc');
  // Scopes this feed to one group bucket (e.g. field 'status', value
  // '<statusId>'); omit both for an ungrouped feed.
  readonly groupField = input<IssueFilterField | undefined>(undefined);
  readonly groupValue = input<string | undefined>(undefined);
  // Optional identity a parent uses to key this feed uniquely. Needed for the
  // two-level (primary, sub) sub-grouping case where a bare `groupValue` (e.g.
  // 'none') can repeat across primary groups; parents set `feedKey` to a
  // composite like `${primaryId}/${subId}`. Not part of the query/cache — cache
  // uniqueness already comes from `filters` + `groupValue`. Defaults to
  // `groupValue` when unset.
  readonly feedKey = input<string | undefined>(undefined);
  readonly resolvedFeedKey = computed(() => this.feedKey() ?? this.groupValue());
  readonly limit = input<number>(50);
  // Which view is rendering this feed ('list' | 'kanban' | 'table' | ...) —
  // see the comment on IssueListQueryParams.viewMode for why this is part of
  // the cache key.
  readonly viewMode = input<string>('list');
  // See the comment on IssueListQueryParams.subGrouping — only relevant to
  // callers whose view supports client-side sub-grouping.
  readonly subGrouping = input<string>('none');

  private readonly issueQueryService = inject(IssueQuery);
  private readonly cacheSession = `issue-feed-${nextFeedSession++}`;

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
    cacheSession: this.cacheSession,
  }));

  readonly query = injectInfiniteQuery(() => {
    const feedScope = this.feedScope();
    const workspaceId = this.workspaceId();
    const params = this.params();

    if (!feedScope || !workspaceId) {
      // Not yet bound by the parent (see the comment on `feedScope` above).
      // Reuse the `team` factory shape with empty ids so the return type
      // matches every other branch — enabled:false means it never fetches.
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
  // Wrapped in computed() rather than aliased directly (`= this.query.hasNextPage`)
  // — these are methods on the query result object that read its internal
  // `this`; assigning them to a plain field strips that binding, so calling
  // `feed.hasNextPage()` from a template would run with the wrong receiver.
  readonly hasNextPage = computed(() => this.query.hasNextPage());
  readonly isFetchingNextPage = computed(() => this.query.isFetchingNextPage());
  readonly isPending = computed(() => this.query.isPending());

  loadMore() {
    if (this.hasNextPage() && !this.isFetchingNextPage()) {
      this.query.fetchNextPage();
    }
  }
}
