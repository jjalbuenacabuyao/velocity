import {
  HttpClient,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { auth } from '@core/interceptors/auth';
import {
  stubNoSession,
  stubRefreshFailure,
  stubRefreshSession,
  stubSession,
} from '@testing/supabase';

describe('auth interceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([auth])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  /** Kicks off a request and swallows the rejection so specs can assert calmly. */
  function send() {
    const settled: { error?: unknown; value?: unknown } = {};
    http.get('/api/me').subscribe({
      next: (value) => (settled.value = value),
      error: (error) => (settled.error = error),
    });

    return settled;
  }

  it('attaches the current access token as a bearer header', async () => {
    stubSession('token-1');
    send();
    await Promise.resolve();

    const request = backend.expectOne('/api/me');
    expect(request.request.headers.get('Authorization')).toBe('Bearer token-1');
    request.flush({});
  });

  it('sends no Authorization header when there is no session', async () => {
    stubNoSession();
    send();
    await Promise.resolve();

    const request = backend.expectOne('/api/me');
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({});
  });

  it('refreshes and replays once on a 401', async () => {
    stubSession('stale-token');
    const { spy: refresh } = stubRefreshSession('fresh-token');

    const settled = send();
    await Promise.resolve();

    backend
      .expectOne('/api/me')
      .flush({ error: 'expired' }, { status: 401, statusText: 'Unauthorized' });
    await Promise.resolve();
    await Promise.resolve();

    const retried = backend.expectOne('/api/me');
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(retried.request.headers.get('Authorization')).toBe(
      'Bearer fresh-token',
    );
    retried.flush({ id: 'u1' });

    expect(settled.value).toEqual({ id: 'u1' });
  });

  it('gives up when the refresh returns the same token', async () => {
    // Replaying with an identical token would just 401 again, so the original
    // error has to propagate instead of looping.
    stubSession('stale-token');
    stubRefreshSession('stale-token');

    const settled = send();
    await Promise.resolve();

    backend
      .expectOne('/api/me')
      .flush({ error: 'expired' }, { status: 401, statusText: 'Unauthorized' });
    await Promise.resolve();
    await Promise.resolve();

    expect(settled.error).toMatchObject({ status: 401 });
  });

  it('gives up when the refresh yields no session', async () => {
    stubSession('stale-token');
    stubRefreshFailure();

    const settled = send();
    await Promise.resolve();

    backend
      .expectOne('/api/me')
      .flush({ error: 'expired' }, { status: 401, statusText: 'Unauthorized' });
    await Promise.resolve();
    await Promise.resolve();

    expect(settled.error).toMatchObject({ status: 401 });
  });

  it('does not try to refresh a 401 when there was no token to begin with', async () => {
    stubNoSession();
    const { spy: refresh } = stubRefreshSession();

    const settled = send();
    await Promise.resolve();

    backend
      .expectOne('/api/me')
      .flush({ error: 'nope' }, { status: 401, statusText: 'Unauthorized' });
    await Promise.resolve();

    expect(refresh).not.toHaveBeenCalled();
    expect(settled.error).toMatchObject({ status: 401 });
  });

  it('propagates non-401 errors without refreshing', async () => {
    stubSession('token-1');
    const { spy: refresh } = stubRefreshSession();

    const settled = send();
    await Promise.resolve();

    backend
      .expectOne('/api/me')
      .flush({ error: 'boom' }, { status: 500, statusText: 'Server Error' });
    await Promise.resolve();

    expect(refresh).not.toHaveBeenCalled();
    expect(settled.error).toMatchObject({ status: 500 });
  });

  it('only replays once — a second 401 propagates', async () => {
    stubSession('stale-token');
    stubRefreshSession('fresh-token');

    const settled = send();
    await Promise.resolve();

    backend
      .expectOne('/api/me')
      .flush({}, { status: 401, statusText: 'Unauthorized' });
    await Promise.resolve();
    await Promise.resolve();

    backend
      .expectOne('/api/me')
      .flush({}, { status: 401, statusText: 'Unauthorized' });
    await Promise.resolve();

    expect(settled.error).toMatchObject({ status: 401 });
  });
});
