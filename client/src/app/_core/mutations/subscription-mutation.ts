import { inject, Service } from '@angular/core';
import { mutationOptions, QueryClient } from '@tanstack/angular-query';
import { Subscription, SubscriptionRepo } from '@core/api/subscription-repo';
import { SubscriptionQuery } from '@core/queries';
import { Thread } from '@_shared/types';

@Service()
export class SubscriptionMutation {
  private subscriptionRepo = inject(SubscriptionRepo);
  private subscriptionQuery = inject(SubscriptionQuery);
  private queryClient = inject(QueryClient);

  readonly keys = {
    subscribe: ({ type, id }: Thread) => [type, 'subscribe', id],
    unsubscribe: ({ type, id }: Thread) => [type, 'unsubscribe', id],
  };

  subscribe(workspaceId: string, thread: Thread) {
    return mutationOptions({
      mutationKey: this.keys.subscribe(thread),
      mutationFn: () => this.subscriptionRepo.subscribe(workspaceId, thread),
      onMutate: () => {
        const previous = this.getSubscription(thread);
        this.setSubscription(thread, { subscribed: true });
        return previous;
      },
      onError: (_error, _vars, previous) => {
        this.restoreSubscription(thread, previous);
      },
      onSettled: () => {
        this.invalidateSubscription(thread);
      },
    });
  }

  unsubscribe(workspaceId: string, thread: Thread) {
    return mutationOptions({
      mutationKey: this.keys.unsubscribe(thread),
      mutationFn: () => this.subscriptionRepo.unsubscribe(workspaceId, thread),
      onMutate: () => {
        const previous = this.getSubscription(thread);
        this.setSubscription(thread, { subscribed: false });
        return previous;
      },
      onError: (_error, _vars, previous) => {
        this.restoreSubscription(thread, previous);
      },
      onSettled: () => {
        this.invalidateSubscription(thread);
      },
    });
  }

  private getSubscription(thread: Thread) {
    return this.queryClient.getQueryData<Subscription>(
      this.subscriptionQuery.keys.subscription(thread),
    );
  }

  private setSubscription(thread: Thread, data: Subscription) {
    this.queryClient.setQueryData(
      this.subscriptionQuery.keys.subscription(thread),
      data,
    );
  }

  private restoreSubscription(
    thread: Thread,
    previous: Subscription | undefined,
  ) {
    if (!previous) return;

    this.setSubscription(thread, previous);
  }

  private invalidateSubscription(thread: Thread) {
    this.queryClient.invalidateQueries({
      queryKey: this.subscriptionQuery.keys.subscription(thread),
    });
  }
}
