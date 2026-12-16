/**
 * jsdom ships a real WebSocket that would attempt a live connection, so
 * `_core/realtime` specs must replace it. Install once per spec (usually in
 * `beforeEach`); `vi.unstubAllGlobals()` in the global `afterEach` restores it.
 */
export class FakeWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;

  /** Every socket constructed since the last `installFakeWebSocket()`. */
  static instances: FakeWebSocket[] = [];

  readonly CONNECTING = FakeWebSocket.CONNECTING;
  readonly OPEN = FakeWebSocket.OPEN;
  readonly CLOSING = FakeWebSocket.CLOSING;
  readonly CLOSED = FakeWebSocket.CLOSED;

  readyState = FakeWebSocket.CONNECTING;
  closeCalled = false;
  closeCode: number | undefined;
  sent: string[] = [];

  onopen: ((event: unknown) => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  onclose: ((event: unknown) => void) | null = null;

  private listeners = new Map<string, ((event: any) => void)[]>();

  constructor(readonly url: string) {
    FakeWebSocket.instances.push(this);
  }

  addEventListener(type: string, handler: (event: any) => void): void {
    const existing = this.listeners.get(type) ?? [];
    this.listeners.set(type, [...existing, handler]);
  }

  removeEventListener(type: string, handler: (event: any) => void): void {
    this.listeners.set(
      type,
      (this.listeners.get(type) ?? []).filter((h) => h !== handler),
    );
  }

  send(data: string): void {
    this.sent.push(data);
  }

  close(code?: number): void {
    this.closeCalled = true;
    this.closeCode = code;
    this.readyState = FakeWebSocket.CLOSED;
  }

  // --- test drivers -------------------------------------------------------

  emitOpen(): void {
    this.readyState = FakeWebSocket.OPEN;
    this.dispatch('open', {});
  }

  /** Sends a frame. Objects are JSON-stringified, strings passed through raw. */
  emitMessage(payload: unknown): void {
    const data =
      typeof payload === 'string' ? payload : JSON.stringify(payload);
    this.dispatch('message', { data });
  }

  emitError(): void {
    this.dispatch('error', {});
  }

  emitClose(code = 1006): void {
    this.readyState = FakeWebSocket.CLOSED;
    this.dispatch('close', { code });
  }

  private dispatch(type: string, event: any): void {
    const inline = (this as any)[`on${type}`];
    if (typeof inline === 'function') inline.call(this, event);
    for (const handler of this.listeners.get(type) ?? []) handler(event);
  }
}

export function installFakeWebSocket(): typeof FakeWebSocket {
  FakeWebSocket.instances = [];
  vi.stubGlobal('WebSocket', FakeWebSocket);

  return FakeWebSocket;
}

/** The most recently constructed fake socket. */
export function lastSocket(): FakeWebSocket {
  const socket = FakeWebSocket.instances.at(-1);
  if (!socket) throw new Error('No WebSocket was constructed');

  return socket;
}
