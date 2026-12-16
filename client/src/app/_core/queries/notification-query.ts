import { inject, Service } from '@angular/core';
import { queryOptions } from '@tanstack/angular-query-experimental';
import { NotificationRepo } from '@core/api/notification-repo';

@Service()
export class NotificationQuery {
  private notificationRepo = inject(NotificationRepo);

  readonly keys = {
    list: (workspaceId: string) => ['notifications', workspaceId],
  };

  getNotifications(workspaceId: string) {
    return queryOptions({
      queryKey: this.keys.list(workspaceId),
      queryFn: () => this.notificationRepo.getNotifications(workspaceId),
    });
  }
}
