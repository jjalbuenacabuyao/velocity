import { InjectionToken } from '@angular/core';
import Echo from 'laravel-echo';
import Pusher from 'pusher-js';
import { environment } from '../../../environments/environment';

export type EchoChannel = {
  listen(event: string, callback: (data: unknown) => void): EchoChannel;
  subscribed(callback: () => void): EchoChannel;
};

export type EchoClient = {
  private(channel: string): EchoChannel;
  leave(channel: string): void;
  socketId(): string | undefined;
  disconnect(): void;
};

const xsrfToken = () =>
  decodeURIComponent(
    document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/)?.[1] ?? '',
  );

export const ECHO_FACTORY = new InjectionToken<() => EchoClient>(
  'ECHO_FACTORY',
  {
    providedIn: 'root',
    factory: () => () => {
      const { key, host, port, secure } = environment.reverb;

      const pusher = new Pusher(key, {
        cluster: '',
        wsHost: host,
        wsPort: port,
        wssPort: port,
        forceTLS: secure,
        enabledTransports: ['ws', 'wss'],
        disableStats: true,
        channelAuthorization: {
          endpoint: '/broadcasting/auth',
          transport: 'ajax',
          headersProvider: () => ({ 'X-XSRF-TOKEN': xsrfToken() }),
        },
      });

      return new Echo({
        broadcaster: 'reverb',
        key,
        client: pusher,
        withoutInterceptors: true,
      });
    },
  },
);
