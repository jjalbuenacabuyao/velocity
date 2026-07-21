import { inject, Service } from '@angular/core';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { NotificationQuery } from '@core/queries';
import { Notification, NotificationsResponse } from '@_shared/types';
import { RealtimeSocket } from './realtime-socket';

@Service()
export class NotificationRealtime {
  private queryClient = inject(QueryClient);
  private notificationQuery = inject(NotificationQuery);
  private socket = inject(RealtimeSocket);

  private connectedWorkspaceId: string | null = null;
  private release: (() => void) | null = null;
  private teardown: (() => void)[] = [];

  connect(workspaceId: string) {
    if (this.connectedWorkspaceId === workspaceId) return;

    this.disconnect();
    this.connectedWorkspaceId = workspaceId;

    this.teardown = [
      this.socket.subscribe((event, eventWorkspaceId) => {
        if (event.type !== 'notification') return;
        this.prepend(eventWorkspaceId, event.data);
      }),
      // Resync anything that arrived while we were disconnected.
      this.socket.onOpen((openWorkspaceId) => {
        this.queryClient.invalidateQueries({
          queryKey: this.notificationQuery.keys.list(openWorkspaceId),
        });
      }),
    ];

    this.release = this.socket.acquire(workspaceId);
  }

  disconnect() {
    for (const teardown of this.teardown) teardown();
    this.teardown = [];

    this.release?.();
    this.release = null;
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

      // Ignore if we already have it (e.g. our own action echoed back).
      if (old.notifications.some((n) => n.id === notification.id)) return old;

      return {
        notifications: [notification, ...old.notifications],
        unreadCount: old.unreadCount + (notification.read ? 0 : 1),
      };
    });
  }
}
