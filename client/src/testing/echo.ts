import { TestBed } from '@angular/core/testing';
import { Session } from '@core/auth';
import {
  ECHO_FACTORY,
  EchoChannel,
  EchoClient,
} from '@core/realtime/echo-client';
import { RealtimeEvent } from '@core/realtime/realtime-socket';

export class FakeChannel implements EchoChannel {
  private readonly listeners = new Map<string, ((data: unknown) => void)[]>();
  private readonly subscribedCallbacks: (() => void)[] = [];

  listen(event: string, callback: (data: unknown) => void): this {
    this.listeners.set(event, [...(this.listeners.get(event) ?? []), callback]);

    return this;
  }

  subscribed(callback: () => void): this {
    this.subscribedCallbacks.push(callback);

    return this;
  }

  emitOpen(): void {
    for (const callback of this.subscribedCallbacks) callback();
  }

  emitMessage(event: RealtimeEvent | { type: string; data: unknown }): void {
    for (const callback of this.listeners.get(`.${event.type}`) ?? []) {
      callback(event.data);
    }
  }
}

export class FakeEcho implements EchoClient {
  readonly channels = new Map<string, FakeChannel>();
  readonly left: string[] = [];
  disconnected = false;

  private(name: string): FakeChannel {
    const channel = new FakeChannel();
    this.channels.set(name, channel);

    return channel;
  }

  leave(name: string): void {
    this.left.push(name);
  }

  socketId(): string | undefined {
    return undefined;
  }

  disconnect(): void {
    this.disconnected = true;
  }
}

let instances: FakeEcho[] = [];

export function installFakeEcho(userId = 'u1'): FakeEcho[] {
  instances = [];
  TestBed.configureTestingModule({
    providers: [
      {
        provide: ECHO_FACTORY,
        useValue: () => {
          const echo = new FakeEcho();
          instances.push(echo);

          return echo;
        },
      },
      { provide: Session, useValue: { userId: () => userId } },
    ],
  });

  return instances;
}

export function lastChannel(): FakeChannel {
  const channels = [...(instances.at(-1)?.channels.values() ?? [])];
  const channel = channels.at(-1);
  if (!channel) throw new Error('No channel was subscribed to');

  return channel;
}
