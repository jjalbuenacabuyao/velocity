import { computed, Directive, inject, input } from '@angular/core';
import { injectQuery } from '@tanstack/angular-query';
import { IssueQuery } from '@core/queries';
import { IssueSummaryQueryParams } from '@core/queries/issue-query';
import { IssueQueryFilter } from '@_shared/types';
import { IssueListScope } from '../issue-group-feed/issue-group-feed';

@Directive({
  selector: '[velIssueGroupSummary]',
  exportAs: 'issueGroupSummary',
})
export class IssueGroupSummary {
  readonly workspaceId = input<string>('');
  readonly feedScope = input<IssueListScope | undefined>(undefined);
  readonly filters = input<IssueQueryFilter[]>([]);
  readonly search = input<string>('');
  readonly groupBy = input<string>('none');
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
  readonly unscheduled = computed(() => this.query.data()?.unscheduled ?? 0);
  readonly isPending = computed(() => this.query.isPending());
  readonly isPlaceholderData = computed(() => this.query.isPlaceholderData());
  readonly hasError = computed(
    () => this.query.isError() && this.query.data() === undefined,
  );

  retry() {
    void this.query.refetch();
  }
}
