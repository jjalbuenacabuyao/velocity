import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideBell } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { params } from '@signality/core';
import { injectMutation, injectQuery } from '@tanstack/angular-query';
import type { BrnDialogState } from '@spartan-ng/brain/dialog';
import { DateTime } from 'luxon';
import { NotificationQuery } from '@core/queries';
import { NotificationMutation } from '@core/mutations';
import { Notification } from '@_shared/types';

@Component({
  selector: 'vel-notification-popover',
  imports: [HlmPopoverImports, HlmButtonImports, NgIcon, RouterLink],
  templateUrl: './notification-popover.html',
  viewProviders: [provideIcons({ lucideBell })],
})
export class NotificationPopover {
  private notificationQueryService = inject(NotificationQuery);
  private notificationMutationService = inject(NotificationMutation);

  private routeParams = params<{ workspaceId: string }>();
  protected readonly workspaceId = computed(
    () => this.routeParams().workspaceId,
  );

  protected readonly popoverState = signal<BrnDialogState | null>(null);

  protected readonly notificationsQuery = injectQuery(() => ({
    ...this.notificationQueryService.getNotifications(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));

  protected readonly notifications = computed(
    () => this.notificationsQuery.data()?.notifications ?? [],
  );
  protected readonly unreadCount = computed(
    () => this.notificationsQuery.data()?.unreadCount ?? 0,
  );

  protected readonly markReadMutation = injectMutation(() => ({
    ...this.notificationMutationService.markRead(this.workspaceId() ?? ''),
  }));

  protected readonly markAllReadMutation = injectMutation(() => ({
    ...this.notificationMutationService.markAllRead(this.workspaceId() ?? ''),
  }));

  protected markAllRead() {
    this.markAllReadMutation.mutate();
  }

  protected onNotificationClicked(notification: Notification) {
    if (notification.read) return;

    this.markReadMutation.mutate(notification.id);
  }

  protected route(notification: Notification) {
    const { issue, sprint } = notification;
    const target = issue ?? sprint;
    if (!target) return null;

    return [
      '/workspaces',
      this.workspaceId(),
      'teams',
      target.teamId,
      issue ? 'issues' : 'sprints',
      target.id,
    ];
  }

  protected getRelativeTime(notification: Notification) {
    return DateTime.fromISO(notification.createdAt).toRelative();
  }
}
