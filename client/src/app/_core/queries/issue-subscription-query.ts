import { inject, Service } from '@angular/core';
import { queryOptions } from '@tanstack/angular-query-experimental';
import { IssueSubscriptionRepo } from '@core/api/issue-subscription-repo';

@Service()
export class IssueSubscriptionQuery {
  private issueSubscriptionRepo = inject(IssueSubscriptionRepo);

  // Deliberately not prefixed with 'issue' — issue-mutation.ts and
  // sprint-mutation.ts broadly invalidate `['issue']` on every field edit,
  // which would otherwise force-refetch this on every keystroke and race
  // against this feature's own mutation-driven refetches.
  readonly keys = {
    subscription: (issueId: string) => ['issue-subscription', issueId],
  };

  getSubscription(workspaceId: string, issueId: string) {
    return queryOptions({
      queryKey: this.keys.subscription(issueId),
      queryFn: () =>
        this.issueSubscriptionRepo.getSubscription(workspaceId, issueId),
    });
  }
}
