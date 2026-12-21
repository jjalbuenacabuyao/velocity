import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { Thread } from '@_shared/types';
import { threadUrl } from './thread-url';

export type Subscription = { subscribed: boolean };

@Service()
export class SubscriptionRepo {
  private http = inject(HttpClient);

  getSubscription(workspaceId: string, thread: Thread) {
    return lastValueFrom(
      this.http.get<Subscription>(
        `${threadUrl(workspaceId, thread)}/subscription`,
      ),
    );
  }

  subscribe(workspaceId: string, thread: Thread) {
    return lastValueFrom(
      this.http.post<Subscription>(
        `${threadUrl(workspaceId, thread)}/subscription`,
        {},
      ),
    );
  }

  unsubscribe(workspaceId: string, thread: Thread) {
    return lastValueFrom(
      this.http.delete<Subscription>(
        `${threadUrl(workspaceId, thread)}/subscription`,
      ),
    );
  }
}
