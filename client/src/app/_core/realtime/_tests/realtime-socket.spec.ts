import { TestBed } from '@angular/core/testing';
import { RealtimeEvent, RealtimeSocket } from '@core/realtime/realtime-socket';
import { installFakeEcho, lastChannel } from '@testing/echo';
import { makeIssue } from '@testing/fixtures';

describe('RealtimeSocket', () => {
  let socket: RealtimeSocket;
  let echoes: ReturnType<typeof installFakeEcho>;
  beforeEach(() => {
    echoes = installFakeEcho('u1');
    socket = TestBed.inject(RealtimeSocket);
  });

  describe('connecting', () => {
    it("subscribes to the user's private channel in the workspace", () => {
      socket.acquire('w1');

      expect(echoes).toHaveLength(1);
      expect([...echoes[0].channels.keys()]).toEqual([
        'workspaces.w1.users.u1',
      ]);
      expect(socket.workspaceId).toBe('w1');
    });
  });

  describe('refcounted lifetime', () => {
    it('keeps the connection while any holder remains', () => {
      const releaseA = socket.acquire('w1');
      const releaseB = socket.acquire('w1');

      releaseA();
      expect(echoes[0].disconnected).toBe(false);

      releaseB();
      expect(echoes[0].left).toEqual(['workspaces.w1.users.u1']);
      expect(echoes[0].disconnected).toBe(true);
      expect(socket.workspaceId).toBeNull();
    });

    it('does not connect again for the same workspace', () => {
      socket.acquire('w1');
      socket.acquire('w1');

      expect(echoes).toHaveLength(1);
    });

    it('ignores a release called twice', () => {
      const release = socket.acquire('w1');
      socket.acquire('w1');

      release();
      release();

      expect(echoes[0].disconnected).toBe(false);
    });

    it('tears down and reconnects when the workspace changes', () => {
      socket.acquire('w1');
      socket.acquire('w2');

      expect(echoes[0].disconnected).toBe(true);
      expect(echoes).toHaveLength(2);
      expect([...echoes[1].channels.keys()]).toEqual([
        'workspaces.w2.users.u1',
      ]);
      expect(socket.workspaceId).toBe('w2');
    });
  });

  describe('events', () => {
    it('fans an event out to every subscriber with the workspace', () => {
      const received: [RealtimeEvent, string][] = [];
      socket.subscribe((event, workspaceId) =>
        received.push([event, workspaceId]),
      );
      socket.subscribe((event, workspaceId) =>
        received.push([event, workspaceId]),
      );
      socket.acquire('w1');

      const issue = makeIssue();
      lastChannel().emitMessage({ type: 'issue:updated', data: issue });

      expect(received).toHaveLength(2);
      expect(received[0][0]).toEqual({ type: 'issue:updated', data: issue });
      expect(received[0][1]).toBe('w1');
    });

    it('stops delivering after unsubscribe', () => {
      const handler = vi.fn();
      const unsubscribe = socket.subscribe(handler);
      socket.acquire('w1');

      unsubscribe();
      lastChannel().emitMessage({ type: 'issue:updated', data: makeIssue() });

      expect(handler).not.toHaveBeenCalled();
    });

    it('reports the first subscription as fresh and a later one as a reconnect', () => {
      const opens: boolean[] = [];
      socket.onOpen((_workspaceId, isReconnect) => opens.push(isReconnect));
      socket.acquire('w1');

      lastChannel().emitOpen();
      expect(opens).toEqual([false]);

      lastChannel().emitOpen();
      expect(opens).toEqual([false, true]);
    });

    it('stops calling an open handler after it unsubscribes', () => {
      const handler = vi.fn();
      const unsubscribe = socket.onOpen(handler);
      socket.acquire('w1');

      unsubscribe();
      lastChannel().emitOpen();

      expect(handler).not.toHaveBeenCalled();
    });
  });
});
