import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { NotificationRepo } from '@core/api/notification-repo';
import { NotificationMutation } from '@core/mutations/notification-mutation';
import { NotificationQuery } from '@core/queries/notification-query';
import { NotificationsResponse } from '@_shared/types';
import { makeNotification } from '@testing/fixtures';
import { flushAsync, runMutation } from '@testing/query';

describe('NotificationMutation', () => {
  const repo = {
    markNotificationRead: vi.fn(),
    markAllNotificationsRead: vi.fn(),
  };

  let mutation: NotificationMutation;
  let client: QueryClient;
  let key: readonly unknown[];
  let seeded: NotificationsResponse;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: NotificationRepo, useValue: repo }],
    });
    mutation = TestBed.inject(NotificationMutation);
    client = TestBed.inject(QueryClient);
    key = TestBed.inject(NotificationQuery).keys.list('w1');

    seeded = {
      notifications: [
        makeNotification({ id: 'n1', read: false }),
        makeNotification({ id: 'n2', read: false }),
        makeNotification({ id: 'n3', read: true }),
      ],
      unreadCount: 2,
    };
    client.setQueryData(key, seeded);
  });

  const cached = () => client.getQueryData<NotificationsResponse>(key)!;

  it('exposes distinct keys for the two operations', () => {
    expect(mutation.keys.markRead).toEqual(['notification', 'markRead']);
    expect(mutation.keys.markAllRead).toEqual(['notification', 'markAllRead']);
  });

  describe('markRead', () => {
    it('flips the flag and decrements the badge count', async () => {
      let resolve!: () => void;
      repo.markNotificationRead.mockReturnValue(
        new Promise<void>((r) => (resolve = r)),
      );

      const pending = runMutation(client, mutation.markRead('w1'), 'n1');
      await flushAsync();

      expect(cached().notifications[0].read).toBe(true);
      expect(cached().unreadCount).toBe(1);

      resolve();
      await pending;
    });

    it('does not double-decrement an already-read notification', async () => {
      repo.markNotificationRead.mockResolvedValue(undefined);

      await runMutation(client, mutation.markRead('w1'), 'n3');

      expect(cached().unreadCount).toBe(2);
    });

    it('ignores an unknown notification id', async () => {
      repo.markNotificationRead.mockResolvedValue(undefined);

      await runMutation(client, mutation.markRead('w1'), 'missing');

      expect(cached()).toEqual(seeded);
    });

    it('never drives the count below zero', async () => {
      client.setQueryData(key, {
        notifications: [makeNotification({ id: 'n1', read: false })],
        unreadCount: 0,
      });
      repo.markNotificationRead.mockResolvedValue(undefined);

      await runMutation(client, mutation.markRead('w1'), 'n1');

      expect(cached().unreadCount).toBe(0);
    });

    it('rolls back on failure', async () => {
      repo.markNotificationRead.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.markRead('w1'), 'n1');

      expect(cached()).toEqual(seeded);
    });

    it('invalidates on settle', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.markNotificationRead.mockResolvedValue(undefined);

      await runMutation(client, mutation.markRead('w1'), 'n1');

      expect(invalidate).toHaveBeenCalledWith({ queryKey: key });
    });
  });

  describe('markAllRead', () => {
    it('marks everything read and zeroes the badge', async () => {
      repo.markAllNotificationsRead.mockResolvedValue(undefined);

      await runMutation(client, mutation.markAllRead('w1'), undefined);

      expect(cached().notifications.every((n) => n.read)).toBe(true);
      expect(cached().unreadCount).toBe(0);
      expect(repo.markAllNotificationsRead).toHaveBeenCalledWith('w1');
    });

    it('rolls back on failure', async () => {
      repo.markAllNotificationsRead.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.markAllRead('w1'), undefined);

      expect(cached()).toEqual(seeded);
    });

    it('tolerates an empty cache', async () => {
      client.removeQueries({ queryKey: key });
      repo.markAllNotificationsRead.mockResolvedValue(undefined);

      await runMutation(client, mutation.markAllRead('w1'), undefined);

      expect(client.getQueryData(key)).toBeUndefined();
    });
  });
});
