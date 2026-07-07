import { inject, Service } from '@angular/core';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { supabase } from '../auth';
import { NotificationQuery } from '../queries';
import { Notification, NotificationsResponse } from '../types';

// Pushes newly created notifications into the TanStack Query cache as they
// arrive over SSE, so the notification popover updates without a refetch.
@Service()
export class NotificationStream {
  private queryClient = inject(QueryClient);
  private notificationQuery = inject(NotificationQuery);

  private eventSource: EventSource | null = null;
  private connectedWorkspaceId: string | null = null;

  async connect(workspaceId: string) {
    if (this.connectedWorkspaceId === workspaceId) return;

    this.disconnect();

    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;

    this.connectedWorkspaceId = workspaceId;

    // EventSource can't set an Authorization header, so the token travels as
    // a query param; the server accepts either for this route.
    const url = `/api/workspaces/${workspaceId}/notifications/stream?token=${encodeURIComponent(token)}`;
    const eventSource = new EventSource(url);

    eventSource.addEventListener('notification', (event: MessageEvent<string>) => {
      const notification = JSON.parse(event.data) as Notification;
      this.prepend(workspaceId, notification);
    });

    this.eventSource = eventSource;
  }

  disconnect() {
    this.eventSource?.close();
    this.eventSource = null;
    this.connectedWorkspaceId = null;
  }

  private prepend(workspaceId: string, notification: Notification) {
    const queryKey = this.notificationQuery.keys.list(workspaceId);

    this.queryClient.setQueryData<NotificationsResponse>(queryKey, (old) => {
      if (!old) {
        return {
          notifications: [notification],
          unreadCount: notification.read ? 0 : 1,
        };
      }

      return {
        notifications: [notification, ...old.notifications],
        unreadCount: old.unreadCount + (notification.read ? 0 : 1),
      };
    });
  }
}
