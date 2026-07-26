import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { NotificationRealtime } from '@core/realtime/notification-realtime';
import { RealtimeSocket } from '@core/realtime/realtime-socket';
import { NotificationQuery } from '@core/queries/notification-query';
import { NotificationsResponse } from '@_shared/types';
import { makeNotification } from '@testing/fixtures';
import { flushAsync } from '@testing/query';
import { stubSession } from '@testing/supabase';
import { installFakeWebSocket, lastSocket } from '@testing/websocket';

describe('NotificationRealtime', () => {
  let realtime: NotificationRealtime;
  let client: QueryClient;
  let key: readonly unknown[];

  beforeEach(() => {
    installFakeWebSocket();
    stubSession();
    realtime = TestBed.inject(NotificationRealtime);
    client = TestBed.inject(QueryClient);
    key = TestBed.inject(NotificationQuery).keys.list('w1');
  });

  afterEach(() => realtime.disconnect());

  const cached = () => client.getQueryData<NotificationsResponse>(key);

  async function connect() {
    realtime.connect('w1');
    await flushAsync();
  }

  it('holds the shared socket open while connected', async () => {
    await connect();

    expect(TestBed.inject(RealtimeSocket).workspaceId).toBe('w1');
  });

  it('is never gated — notifications are app-wide', async () => {
    // Unlike issue/sprint realtime there is no refcount here: the header
    // popover lives on every page, so the stream is always live.
    client.setQueryData(key, { notifications: [], unreadCount: 0 });
    await connect();

    lastSocket().emitMessage({
      type: 'notification',
      data: makeNotification({ id: 'n1', read: false }),
    });

    expect(cached()!.notifications).toHaveLength(1);
  });

  it('prepends the newest notification and bumps the unread badge', async () => {
    client.setQueryData(key, {
      notifications: [makeNotification({ id: 'n0', read: false })],
      unreadCount: 1,
    });
    await connect();

    lastSocket().emitMessage({
      type: 'notification',
      data: makeNotification({ id: 'n1', read: false }),
    });

    expect(cached()!.notifications.map((n) => n.id)).toEqual(['n1', 'n0']);
    expect(cached()!.unreadCount).toBe(2);
  });

  it('does not bump the badge for an already-read notification', async () => {
    client.setQueryData(key, { notifications: [], unreadCount: 0 });
    await connect();

    lastSocket().emitMessage({
      type: 'notification',
      data: makeNotification({ id: 'n1', read: true }),
    });

    expect(cached()!.unreadCount).toBe(0);
  });

  it('ignores a duplicate the optimistic path already inserted', async () => {
    const existing = makeNotification({ id: 'n1', read: false });
    client.setQueryData(key, { notifications: [existing], unreadCount: 1 });
    await connect();

    lastSocket().emitMessage({ type: 'notification', data: existing });

    expect(cached()!.notifications).toHaveLength(1);
    expect(cached()!.unreadCount).toBe(1);
  });

  it('seeds an empty cache from the pushed notification', async () => {
    await connect();

    lastSocket().emitMessage({
      type: 'notification',
      data: makeNotification({ id: 'n1', read: false }),
    });

    expect(cached()).toEqual({
      notifications: [expect.objectContaining({ id: 'n1' })],
      unreadCount: 1,
    });
  });

  it('ignores event types it does not own', async () => {
    client.setQueryData(key, { notifications: [], unreadCount: 0 });
    await connect();

    lastSocket().emitMessage({ type: 'issue:updated', data: { id: 'i1' } });

    expect(cached()!.notifications).toHaveLength(0);
  });

  it('refetches after a reconnect, when pushes may have been missed', async () => {
    await connect();
    const invalidate = vi.spyOn(client, 'invalidateQueries');

    lastSocket().emitOpen();
    expect(invalidate).not.toHaveBeenCalled();

    // A reconnect is signalled by the socket's isReconnect flag.
    vi.useFakeTimers();
    lastSocket().emitClose();
    await vi.advanceTimersByTimeAsync(1000);
    vi.useRealTimers();
    await flushAsync();
    lastSocket().emitOpen();

    expect(invalidate).toHaveBeenCalledWith({ queryKey: key });
  });

  it('is idempotent for the same workspace', async () => {
    await connect();
    const socketBefore = lastSocket();

    realtime.connect('w1');
    await flushAsync();

    expect(lastSocket()).toBe(socketBefore);
  });

  it('switches workspaces cleanly', async () => {
    await connect();
    realtime.connect('w2');
    await flushAsync();

    expect(TestBed.inject(RealtimeSocket).workspaceId).toBe('w2');
  });

  it('stops writing to the cache after disconnect', async () => {
    client.setQueryData(key, { notifications: [], unreadCount: 0 });
    await connect();
    const socket = lastSocket();

    realtime.disconnect();
    socket.emitMessage({
      type: 'notification',
      data: makeNotification({ id: 'n1' }),
    });

    expect(cached()!.notifications).toHaveLength(0);
  });

  it('releases the socket on disconnect', async () => {
    await connect();

    realtime.disconnect();

    expect(TestBed.inject(RealtimeSocket).workspaceId).toBeNull();
  });
});
