import { EnvironmentProviders } from '@angular/core';
import {
  MutationObserver,
  QueryClient,
  provideTanStackQuery,
} from '@tanstack/angular-query';

/**
 * A QueryClient tuned for tests: no retries (so a rejected mutationFn surfaces
 * immediately instead of after backoff) and no refetch-on-focus/reconnect
 * (jsdom fires those during fixture teardown).
 *
 * `gcTime` is deliberately infinite. Cross-test isolation already comes from a
 * fresh client per test (see `test-providers.ts`), whereas a short gcTime
 * collects data seeded with `setQueryData` the moment a macrotask elapses —
 * which silently empties the cache a spec is about to assert on.
 */
export function makeTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: Infinity,
        staleTime: 0,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
      },
      mutations: { retry: false },
    },
  });
}

export function provideTestQuery(
  client = makeTestQueryClient(),
): EnvironmentProviders {
  return provideTanStackQuery(() => client);
}

/**
 * Lets every pending microtask run before asserting. Needed to observe an
 * optimistic write while the request is still in flight: several mutations
 * declare `async onMutate` (it awaits `cancelQueries`), so a single
 * `await Promise.resolve()` lands too early.
 */
export function flushAsync(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

type AnyMutationOptions = {
  mutationFn?: (...args: any[]) => Promise<any>;
  [key: string]: any;
};

export async function runMutation<TVars>(
  client: QueryClient,
  options: AnyMutationOptions,
  variables: TVars,
): Promise<unknown> {
  const observer = new MutationObserver(client, options as any);

  try {
    return await observer.mutate(variables as any);
  } catch {
    return undefined;
  }
}

export function callQueryFn<T = unknown>(options: {
  queryFn?: unknown;
}): Promise<T> {
  const queryFn = options.queryFn as (context: any) => Promise<T>;

  return queryFn({ signal: new AbortController().signal, meta: undefined });
}

export function callInfiniteQueryFn<T = unknown>(
  options: { queryFn?: unknown },
  pageParam: unknown = null,
): Promise<T> {
  const queryFn = options.queryFn as (context: any) => Promise<T>;

  return queryFn({
    pageParam,
    signal: new AbortController().signal,
    meta: undefined,
  });
}
