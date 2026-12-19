import Echo from 'laravel-echo';
import Pusher from 'pusher-js';
import { environment } from '../../../environments/environment';
import type { EchoClient } from './echo-client';

const xsrfToken = () =>
  decodeURIComponent(
    document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/)?.[1] ?? '',
  );

export function createEcho(): EchoClient {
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
}
