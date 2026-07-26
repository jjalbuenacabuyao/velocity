import { computed, Directive, inject, input } from '@angular/core';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { IssueQuery } from '@core/queries';
import { IssueSummaryQueryParams } from '@core/queries/issue-query';
import { IssueFilter } from '@_shared/types';
import { IssueListScope } from '../issue-group-feed/issue-group-feed';

/**
 * Headless source for one scoped issue **summary** (per-group counts + total),
 * the summary-side counterpart of IssueGroupFeed. A parent attaches one per
 * primary group to fetch that group's sub-group counts server-side
 * (`filters` = base + primary-group predicate, `groupBy` = the sub field), so
 * sub-group headers show true DB totals instead of a loaded-page slice.
 *
 * Directive, not component, for the same reason as IssueGroupFeed: it must
 * attach to whatever host element a view already needs (a `<tbody>` in the
 * table view, a `<ng-container>`/`<div class="contents">` elsewhere) without
 * introducing a tag the HTML parser would foster-parent out of a `<table>`.
 * Consume via a template ref: `#summary="issueGroupSummary"`.
 */
@Directive({
  selector: '[velIssueGroupSummary]',
  exportAs: 'issueGroupSummary',
})
export class IssueGroupSummary {
  // Not .required(): injectQuery's factory runs synchronously during
  // construction, before Angular applies input bindings — reading a required()
  // input there throws NG0950. Falsy defaults double as the "not ready" signal.
  readonly workspaceId = input<string>('');
  readonly feedScope = input<IssueListScope | undefined>(undefined);
  readonly filters = input<IssueFilter[]>([]);
  readonly search = input<string>('');
  readonly groupBy = input<string>('none');
  // Identity for the parent to key this summary by (the primary group id).
  readonly summaryKey = input<string>('');

  private readonly issueQueryService = inject(IssueQuery);

  private readonly params = computed<IssueSummaryQueryParams>(() => ({
    filters: this.filters(),
    search: this.search(),
    groupBy: this.groupBy(),
  }));

  readonly query = injectQuery(() => {
    const feedScope = this.feedScope();
    const workspaceId = this.workspaceId();
    const params = this.params();
    const enabled = !!feedScope && !!workspaceId;

    if (!feedScope) {
      return {
        ...this.issueQueryService.teamIssuesSummary('', '', params),
        enabled: false,
      };
    }

    switch (feedScope.kind) {
      case 'team':
        return {
          ...this.issueQueryService.teamIssuesSummary(
            workspaceId,
            feedScope.teamId,
            params,
          ),
          enabled,
        };
      case 'project':
        return {
          ...this.issueQueryService.projectIssuesSummary(
            workspaceId,
            feedScope.projectId,
            params,
          ),
          enabled,
        };
      case 'me':
        return {
          ...this.issueQueryService.myIssuesSummary(workspaceId, params),
          enabled,
        };
    }
  });

  readonly counts = computed<Record<string, number>>(() => {
    const counts: Record<string, number> = {};
    for (const group of this.query.data()?.groups ?? []) {
      counts[group.groupKey] = group.count;
    }
    return counts;
  });

  readonly total = computed(() => this.query.data()?.total ?? 0);
  readonly isPending = computed(() => this.query.isPending());
}
