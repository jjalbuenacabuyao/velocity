import { inject, Service } from '@angular/core';
import { queryOptions } from '@tanstack/angular-query';
import { SubscriptionRepo } from '@core/api/subscription-repo';
import { Thread } from '@_shared/types';

@Service()
export class SubscriptionQuery {
  private subscriptionRepo = inject(SubscriptionRepo);

  readonly keys = {
    subscription: ({ type, id }: Thread) => [`${type}-subscription`, id],
  };

  getSubscription(workspaceId: string, thread: Thread) {
    return queryOptions({
      queryKey: this.keys.subscription(thread),
      queryFn: () => this.subscriptionRepo.getSubscription(workspaceId, thread),
    });
  }
}
