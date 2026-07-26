import { inject, Service } from '@angular/core';
import { queryOptions } from '@tanstack/angular-query-experimental';
import { IssueSubscriptionRepo } from '@core/api/issue-subscription-repo';

@Service()
export class IssueSubscriptionQuery {
  private issueSubscriptionRepo = inject(IssueSubscriptionRepo);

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
