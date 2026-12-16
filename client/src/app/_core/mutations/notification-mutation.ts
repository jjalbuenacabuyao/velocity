import { inject, Service } from '@angular/core';
import { mutationOptions, QueryClient } from '@tanstack/angular-query-experimental';
import { NotificationRepo } from '@core/api/notification-repo';
import { NotificationQuery } from '@core/queries';
import { NotificationsResponse } from '@_shared/types';

@Service()
export class NotificationMutation {
  private notificationRepo = inject(NotificationRepo);
  private notificationQuery = inject(NotificationQuery);
  private queryClient = inject(QueryClient);

  readonly keys = {
    markRead: ['notification', 'markRead'],
    markAllRead: ['notification', 'markAllRead'],
  };

  markRead(workspaceId: string) {
    return mutationOptions({
      mutationKey: this.keys.markRead,
      mutationFn: (notificationId: string) =>
        this.notificationRepo.markNotificationRead(workspaceId, notificationId),
      onMutate: (notificationId: string) => {
        const previous = this.getNotifications(workspaceId);

        this.setNotifications(workspaceId, (data) => {
          if (!data) return data;

          const target = data.notifications.find(
            (n) => n.id === notificationId,
          );
          if (!target || target.read) return data;

          return {
            unreadCount: Math.max(0, data.unreadCount - 1),
            notifications: data.notifications.map((n) =>
              n.id === notificationId ? { ...n, read: true } : n,
            ),
          };
        });

        return previous;
      },
      onError: (_error, _notificationId, previous) => {
        this.restoreNotifications(workspaceId, previous);
      },
      onSettled: () => {
        this.invalidateNotifications(workspaceId);
      },
    });
  }

  markAllRead(workspaceId: string) {
    return mutationOptions({
      mutationKey: this.keys.markAllRead,
      mutationFn: () =>
        this.notificationRepo.markAllNotificationsRead(workspaceId),
      onMutate: () => {
        const previous = this.getNotifications(workspaceId);

        this.setNotifications(workspaceId, (data) => {
          if (!data) return data;

          return {
            unreadCount: 0,
            notifications: data.notifications.map((n) => ({
              ...n,
              read: true,
            })),
          };
        });

        return previous;
      },
      onError: (_error, _vars, previous) => {
        this.restoreNotifications(workspaceId, previous);
      },
      onSettled: () => {
        this.invalidateNotifications(workspaceId);
      },
    });
  }

  private getNotifications(workspaceId: string) {
    return this.queryClient.getQueryData<NotificationsResponse>(
      this.notificationQuery.keys.list(workspaceId),
    );
  }

  private setNotifications(
    workspaceId: string,
    updater: (
      data: NotificationsResponse | undefined,
    ) => NotificationsResponse | undefined,
  ) {
    this.queryClient.setQueryData(
      this.notificationQuery.keys.list(workspaceId),
      updater,
    );
  }

  private restoreNotifications(
    workspaceId: string,
    previous: NotificationsResponse | undefined,
  ) {
    if (!previous) return;

    this.queryClient.setQueryData(
      this.notificationQuery.keys.list(workspaceId),
      previous,
    );
  }

  private invalidateNotifications(workspaceId: string) {
    this.queryClient.invalidateQueries({
      queryKey: this.notificationQuery.keys.list(workspaceId),
    });
  }
}
