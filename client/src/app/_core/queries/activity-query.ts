import { inject, Service } from '@angular/core';
import { queryOptions } from '@tanstack/angular-query';
import { ActivityRepo } from '@core/api/activity-repo';
import { STALE_TIME } from '@core/config';
import { Thread } from '@_shared/types';

@Service()
export class ActivityQuery {
  private activityRepo = inject(ActivityRepo);

  readonly keys = {
    activities: ({ type, id }: Thread) => [type, 'activities', id],
  };

  getActivities(workspaceId: string, thread: Thread) {
    return queryOptions({
      queryKey: this.keys.activities(thread),
      queryFn: () => this.activityRepo.getActivities(workspaceId, thread),
      staleTime: STALE_TIME,
    });
  }
}
