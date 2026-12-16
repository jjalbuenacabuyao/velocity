import { inject, Service } from '@angular/core';
import { queryOptions } from '@tanstack/angular-query-experimental';
import { ActivityRepo } from '@core/api/activity-repo';
import { STALE_TIME } from '@core/config';

@Service()
export class ActivityQuery {
  private activityRepo = inject(ActivityRepo);

  readonly keys = {
    issueActivities: (issueId: string) => ['issue', 'activities', issueId],
  };

  getIssueActivities(workspaceId: string, issueId: string) {
    return queryOptions({
      queryKey: this.keys.issueActivities(issueId),
      queryFn: () => this.activityRepo.getIssueActivities(workspaceId, issueId),
      staleTime: STALE_TIME,
    });
  }
}
