import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { NotificationsResponse } from '@_shared/types';

@Service()
export class NotificationRepo {
  private http = inject(HttpClient);

  getNotifications(workspaceId: string) {
    return lastValueFrom(
      this.http.get<NotificationsResponse>(
        `/api/workspaces/${workspaceId}/notifications`,
      ),
    );
  }

  markNotificationRead(workspaceId: string, notificationId: string) {
    return lastValueFrom(
      this.http.patch(
        `/api/workspaces/${workspaceId}/notifications/${notificationId}/read`,
        {},
      ),
    );
  }

  markAllNotificationsRead(workspaceId: string) {
    return lastValueFrom(
      this.http.patch(
        `/api/workspaces/${workspaceId}/notifications/read-all`,
        {},
      ),
    );
  }
}
