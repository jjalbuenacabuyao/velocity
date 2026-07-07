import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';

export type IssueSubscription = { subscribed: boolean };

@Service()
export class IssueSubscriptionRepo {
  private http = inject(HttpClient);

  getSubscription(workspaceId: string, issueId: string) {
    return lastValueFrom(
      this.http.get<IssueSubscription>(
        `/api/workspaces/${workspaceId}/issues/${issueId}/subscription`,
      ),
    );
  }

  subscribe(workspaceId: string, issueId: string) {
    return lastValueFrom(
      this.http.post<IssueSubscription>(
        `/api/workspaces/${workspaceId}/issues/${issueId}/subscription`,
        {},
      ),
    );
  }

  unsubscribe(workspaceId: string, issueId: string) {
    return lastValueFrom(
      this.http.delete<IssueSubscription>(
        `/api/workspaces/${workspaceId}/issues/${issueId}/subscription`,
      ),
    );
  }
}
