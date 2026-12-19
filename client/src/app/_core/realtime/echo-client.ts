import { ErrorHandler, inject, InjectionToken } from '@angular/core';

export type EchoChannel = {
  listen(event: string, callback: (data: unknown) => void): EchoChannel;
  subscribed(callback: () => void): EchoChannel;
};

export type EchoClient = {
  private(channel: string): EchoChannel;
  socketId(): string | undefined;
  disconnect(): void;
};

export const ECHO_FACTORY = new InjectionToken<() => EchoClient>(
  'ECHO_FACTORY',
  {
    providedIn: 'root',
    factory: () => {
      const errorHandler = inject(ErrorHandler);

      return () =>
        deferredEcho(
          import('./create-echo').then(({ createEcho }) => createEcho),
          errorHandler,
        );
    },
  },
);

// Stands in for Echo while its code downloads, so that the login page doesn't
// ship it. What is asked of it meanwhile is replayed in order.
function deferredEcho(
  loading: Promise<() => EchoClient>,
  errorHandler: ErrorHandler,
): EchoClient {
  let echo: EchoClient | null = null;
  let disconnected = false;

  const ready = loading.then(
    (create) => {
      if (!disconnected) echo = create();

      return echo;
    },
    (error: unknown) => {
      errorHandler.handleError(error);

      return null;
    },
  );

  return {
    private(name) {
      const channel = ready.then((client) => client?.private(name));
      const deferred: EchoChannel = {
        listen(event, callback) {
          void channel.then((real) => real?.listen(event, callback));

          return deferred;
        },
        subscribed(callback) {
          void channel.then((real) => real?.subscribed(callback));

          return deferred;
        },
      };

      return deferred;
    },
    socketId: () => echo?.socketId(),
    disconnect() {
      disconnected = true;
      echo?.disconnect();
    },
  };
}
