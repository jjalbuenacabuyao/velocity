import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideBell } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { params } from '@signality/core';
import {
  injectMutation,
  injectQuery,
} from '@tanstack/angular-query-experimental';
import type { BrnDialogState } from '@spartan-ng/brain/dialog';
import { DateTime } from 'luxon';
import { NotificationQuery } from '../../../../libs/queries';
import { NotificationMutation } from '../../../../libs/mutations';
import { NotificationStream } from '../../../../libs/realtime/notification-stream';
import { Notification } from '../../../../libs/types';

@Component({
  selector: 'vel-notification-popover',
  imports: [HlmPopoverImports, HlmButtonImports, NgIcon, RouterLink],
  templateUrl: './notification-popover.html',
  viewProviders: [provideIcons({ lucideBell })],
})
export class NotificationPopover {
  private notificationQueryService = inject(NotificationQuery);
  private notificationMutationService = inject(NotificationMutation);
  private notificationStream = inject(NotificationStream);
  private destroyRef = inject(DestroyRef);

  private routeParams = params<{ workspaceId: string }>();
  protected readonly workspaceId = computed(() => this.routeParams().workspaceId);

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

  private readonly syncNotificationStream = effect(() => {
    const workspaceId = this.workspaceId();
    if (!workspaceId) return;

    this.notificationStream.connect(workspaceId);
  });

  constructor() {
    this.destroyRef.onDestroy(() => this.notificationStream.disconnect());
  }

  protected markAllRead() {
    this.markAllReadMutation.mutate();
  }

  protected onNotificationClicked(notification: Notification) {
    if (notification.read) return;

    this.markReadMutation.mutate(notification.id);
  }

  protected issueRoute(notification: Notification) {
    const issue = notification.issue;
    if (!issue) return null;

    return [
      '/workspaces',
      this.workspaceId(),
      'teams',
      issue.teamId,
      'issues',
      issue.id,
    ];
  }

  protected getRelativeTime(notification: Notification) {
    return DateTime.fromISO(notification.createdAt).toRelative();
  }
}
