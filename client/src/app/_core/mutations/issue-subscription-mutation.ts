import { inject, Service } from '@angular/core';
import { mutationOptions, QueryClient } from '@tanstack/angular-query-experimental';
import { IssueSubscriptionRepo } from '@core/api/issue-subscription-repo';
import { IssueSubscriptionQuery } from '@core/queries';

@Service()
export class IssueSubscriptionMutation {
  private issueSubscriptionRepo = inject(IssueSubscriptionRepo);
  private issueSubscriptionQuery = inject(IssueSubscriptionQuery);
  private queryClient = inject(QueryClient);

  readonly keys = {
    subscribe: (issueId: string) => ['issue', 'subscribe', issueId],
    unsubscribe: (issueId: string) => ['issue', 'unsubscribe', issueId],
  };

  subscribe(workspaceId: string, issueId: string) {
    return mutationOptions({
      mutationKey: this.keys.subscribe(issueId),
      mutationFn: () =>
        this.issueSubscriptionRepo.subscribe(workspaceId, issueId),
      onMutate: () => {
        const previous = this.getSubscription(issueId);
        this.setSubscription(issueId, { subscribed: true });
        return previous;
      },
      onError: (_error, _vars, previous) => {
        this.restoreSubscription(issueId, previous);
      },
      onSettled: () => {
        this.invalidateSubscription(issueId);
      },
    });
  }

  unsubscribe(workspaceId: string, issueId: string) {
    return mutationOptions({
      mutationKey: this.keys.unsubscribe(issueId),
      mutationFn: () =>
        this.issueSubscriptionRepo.unsubscribe(workspaceId, issueId),
      onMutate: () => {
        const previous = this.getSubscription(issueId);
        this.setSubscription(issueId, { subscribed: false });
        return previous;
      },
      onError: (_error, _vars, previous) => {
        this.restoreSubscription(issueId, previous);
      },
      onSettled: () => {
        this.invalidateSubscription(issueId);
      },
    });
  }

  private getSubscription(issueId: string) {
    return this.queryClient.getQueryData<{ subscribed: boolean }>(
      this.issueSubscriptionQuery.keys.subscription(issueId),
    );
  }

  private setSubscription(issueId: string, data: { subscribed: boolean }) {
    this.queryClient.setQueryData(
      this.issueSubscriptionQuery.keys.subscription(issueId),
      data,
    );
  }

  private restoreSubscription(
    issueId: string,
    previous: { subscribed: boolean } | undefined,
  ) {
    if (!previous) return;

    this.queryClient.setQueryData(
      this.issueSubscriptionQuery.keys.subscription(issueId),
      previous,
    );
  }

  private invalidateSubscription(issueId: string) {
    this.queryClient.invalidateQueries({
      queryKey: this.issueSubscriptionQuery.keys.subscription(issueId),
    });
  }
}
