import { TestBed } from '@angular/core/testing';
import { RealtimeEvent, RealtimeSocket } from '@core/realtime/realtime-socket';
import { makeIssue } from '@testing/fixtures';
import { flushAsync } from '@testing/query';
import {
  FakeWebSocket,
  installFakeWebSocket,
  lastSocket,
} from '@testing/websocket';

describe('RealtimeSocket', () => {
  let socket: RealtimeSocket;
  beforeEach(() => {
    installFakeWebSocket();
    socket = TestBed.inject(RealtimeSocket);
  });

  describe('connecting', () => {
    it('opens one socket for the workspace on the page origin', async () => {
      socket.acquire('w1');
      await flushAsync();

      expect(FakeWebSocket.instances).toHaveLength(1);
      expect(lastSocket().url).toBe(
        `ws://${location.host}/api/workspaces/w1/ws`,
      );
      expect(socket.workspaceId).toBe('w1');
    });
  });

  describe('refcounted lifetime', () => {
    it('keeps the socket open while any holder remains', async () => {
      const releaseA = socket.acquire('w1');
      const releaseB = socket.acquire('w1');
      await flushAsync();

      releaseA();
      expect(lastSocket().closeCalled).toBe(false);

      releaseB();
      expect(lastSocket().closeCalled).toBe(true);
      expect(socket.workspaceId).toBeNull();
    });

    it('does not open a second socket for the same workspace', async () => {
      socket.acquire('w1');
      await flushAsync();
      socket.acquire('w1');
      await flushAsync();

      expect(FakeWebSocket.instances).toHaveLength(1);
    });

    it('ignores a release called twice', async () => {
      const release = socket.acquire('w1');
      socket.acquire('w1');
      await flushAsync();

      release();
      release();

      expect(lastSocket().closeCalled).toBe(false);
    });

    it('tears down and reopens when the workspace changes', async () => {
      socket.acquire('w1');
      await flushAsync();
      const first = lastSocket();

      socket.acquire('w2');
      await flushAsync();

      expect(first.closeCalled).toBe(true);
      expect(FakeWebSocket.instances).toHaveLength(2);
      expect(lastSocket().url).toContain('/api/workspaces/w2/ws');
      expect(socket.workspaceId).toBe('w2');
    });
  });

  describe('events', () => {
    it('fans a parsed event out to every subscriber with the workspace', async () => {
      const received: [RealtimeEvent, string][] = [];
      socket.subscribe((event, workspaceId) =>
        received.push([event, workspaceId]),
      );
      socket.subscribe((event, workspaceId) =>
        received.push([event, workspaceId]),
      );
      socket.acquire('w1');
      await flushAsync();

      const issue = makeIssue();
      lastSocket().emitMessage({ type: 'issue:updated', data: issue });

      expect(received).toHaveLength(2);
      expect(received[0][0]).toEqual({ type: 'issue:updated', data: issue });
      expect(received[0][1]).toBe('w1');
    });

    it('stops delivering after unsubscribe', async () => {
      const handler = vi.fn();
      const unsubscribe = socket.subscribe(handler);
      socket.acquire('w1');
      await flushAsync();

      unsubscribe();
      lastSocket().emitMessage({ type: 'issue:updated', data: makeIssue() });

      expect(handler).not.toHaveBeenCalled();
    });

    it('swallows a malformed frame instead of throwing', async () => {
      const handler = vi.fn();
      socket.subscribe(handler);
      socket.acquire('w1');
      await flushAsync();

      expect(() => lastSocket().emitMessage('not json')).not.toThrow();
      expect(handler).not.toHaveBeenCalled();
    });

    it('reports the first open as fresh and a later one as a reconnect', async () => {
      const opens: boolean[] = [];
      socket.onOpen((_workspaceId, isReconnect) => opens.push(isReconnect));
      socket.acquire('w1');
      await flushAsync();

      lastSocket().emitOpen();
      expect(opens).toEqual([false]);

      // Drop the connection and let the backoff timer fire.
      vi.useFakeTimers();
      lastSocket().emitClose();
      await vi.advanceTimersByTimeAsync(1000);
      vi.useRealTimers();
      await flushAsync();

      lastSocket().emitOpen();
      expect(opens).toEqual([false, true]);
    });

    it('stops calling an open handler after it unsubscribes', async () => {
      const handler = vi.fn();
      const unsubscribe = socket.onOpen(handler);
      socket.acquire('w1');
      await flushAsync();

      unsubscribe();
      lastSocket().emitOpen();

      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe('reconnect backoff', () => {
    it('waits before reconnecting, doubling each attempt', async () => {
      socket.acquire('w1');
      await flushAsync();
      vi.useFakeTimers();

      lastSocket().emitClose();
      expect(FakeWebSocket.instances).toHaveLength(1);

      await vi.advanceTimersByTimeAsync(999);
      expect(FakeWebSocket.instances).toHaveLength(1);

      await vi.advanceTimersByTimeAsync(1);
      expect(FakeWebSocket.instances).toHaveLength(2);

      // Second failure waits twice as long.
      lastSocket().emitClose();
      await vi.advanceTimersByTimeAsync(1999);
      expect(FakeWebSocket.instances).toHaveLength(2);
      await vi.advanceTimersByTimeAsync(1);
      expect(FakeWebSocket.instances).toHaveLength(3);

      vi.useRealTimers();
    });

    it('does not reconnect after the last holder released', async () => {
      const release = socket.acquire('w1');
      await flushAsync();
      vi.useFakeTimers();

      release();
      lastSocket().emitClose();
      await vi.advanceTimersByTimeAsync(60_000);

      expect(FakeWebSocket.instances).toHaveLength(1);
      vi.useRealTimers();
    });

    it('cancels a pending reconnect when the socket is released', async () => {
      const release = socket.acquire('w1');
      await flushAsync();
      vi.useFakeTimers();

      lastSocket().emitClose();
      release();
      await vi.advanceTimersByTimeAsync(60_000);

      expect(FakeWebSocket.instances).toHaveLength(1);
      vi.useRealTimers();
    });
  });
});
