import { supabase } from '@core/auth';

/**
 * The Supabase client in `_core/auth/supabase.ts` is a module-level const, not
 * an injectable, so there is no DI seam for it — and `vi.mock()` of first-party
 * modules is unavailable under the Angular unit-test builder (it throws for
 * relative specifiers, and `@core/*` aliases don't exist at runtime because the
 * builder pre-bundles the sources).
 *
 * So we spy on the live object graph instead. `vi.restoreAllMocks()` in the
 * global `afterEach` undoes all of it.
 */

export type FakeSession = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
  user: { id: string; email: string; user_metadata: Record<string, unknown> };
};

export function makeSession(overrides: Partial<FakeSession> = {}): FakeSession {
  return {
    access_token: 'test-access-token',
    refresh_token: 'test-refresh-token',
    expires_in: 3600,
    token_type: 'bearer',
    user: {
      id: 'auth-user-1',
      email: 'ada@example.com',
      user_metadata: {},
    },
    ...overrides,
  };
}

/** `auth.getSession()` resolves with a session carrying `accessToken`. */
export function stubSession(accessToken = 'test-access-token') {
  const session = makeSession({ access_token: accessToken });
  const spy = vi
    .spyOn(supabase.auth, 'getSession')
    .mockResolvedValue({ data: { session }, error: null } as any);

  return { session, spy };
}

/** `auth.getSession()` resolves with no session (logged out). */
export function stubNoSession() {
  return vi
    .spyOn(supabase.auth, 'getSession')
    .mockResolvedValue({ data: { session: null }, error: null } as any);
}

/** `auth.refreshSession()` resolves with a session carrying `accessToken`. */
export function stubRefreshSession(accessToken = 'refreshed-access-token') {
  const session = makeSession({ access_token: accessToken });
  const spy = vi.spyOn(supabase.auth, 'refreshSession').mockResolvedValue({
    data: { session, user: session.user },
    error: null,
  } as any);

  return { session, spy };
}

/** `auth.refreshSession()` fails to produce a new session. */
export function stubRefreshFailure() {
  return vi.spyOn(supabase.auth, 'refreshSession').mockResolvedValue({
    data: { session: null, user: null },
    error: null,
  } as any);
}

/** `auth.getUser()` resolves with the given user (or none). */
export function stubUser(user: Partial<FakeSession['user']> | null = {}) {
  return vi.spyOn(supabase.auth, 'getUser').mockResolvedValue({
    data: {
      user:
        user === null
          ? null
          : {
              id: 'auth-user-1',
              email: 'ada@example.com',
              user_metadata: {},
              ...user,
            },
    },
    error: null,
  } as any);
}

export type FakeBucket = {
  upload: ReturnType<typeof vi.fn>;
  remove: ReturnType<typeof vi.fn>;
  getPublicUrl: ReturnType<typeof vi.fn>;
  createSignedUrl: ReturnType<typeof vi.fn>;
};

/**
 * `supabase.storage.from()` builds a fresh object on every call, so spying on a
 * bucket directly is useless — we replace `from` itself and hand back one stable
 * fake the spec can assert on.
 */
export function stubStorageBucket(overrides: Partial<FakeBucket> = {}) {
  const bucket: FakeBucket = {
    upload: vi
      .fn()
      .mockResolvedValue({ data: { path: 'some/path' }, error: null }),
    remove: vi.fn().mockResolvedValue({ data: [], error: null }),
    getPublicUrl: vi
      .fn()
      .mockReturnValue({ data: { publicUrl: 'https://cdn.test/some/path' } }),
    createSignedUrl: vi.fn().mockResolvedValue({
      data: { signedUrl: 'https://cdn.test/signed' },
      error: null,
    }),
    ...overrides,
  };

  const from = vi
    .spyOn(supabase.storage, 'from')
    .mockReturnValue(bucket as any);

  return { bucket, from };
}
