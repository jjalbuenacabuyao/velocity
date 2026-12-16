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
import { baseUrl } from '@core/interceptors/base-url';
import { environment } from '../../../../environments/environment';

/**
 * `environment` is a const binding but a mutable shared object, so the base URL
 * can be swapped per test without mocking the module (which the Angular
 * unit-test builder does not support for first-party code).
 */
function setApiBaseUrl(value: string) {
  (environment as { apiBaseUrl: string }).apiBaseUrl = value;
}

describe('baseUrl interceptor', () => {
  const original = environment.apiBaseUrl;
  let http: HttpClient;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([baseUrl])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    backend.verify();
    setApiBaseUrl(original);
  });

  function expectRewrite(requested: string, expected: string) {
    http.get(requested).subscribe({ error: () => undefined });
    backend.expectOne(expected).flush({});
  }

  it('prefixes an absolute /api path', () => {
    setApiBaseUrl('https://api.test');

    expectRewrite('/api/workspaces', 'https://api.test/api/workspaces');
  });

  it('adds the missing leading slash for a relative api path', () => {
    setApiBaseUrl('https://api.test');

    expectRewrite('api/workspaces', 'https://api.test/api/workspaces');
  });

  it('strips a trailing slash from the base so the URL has no double slash', () => {
    setApiBaseUrl('https://api.test/');

    expectRewrite('/api/workspaces', 'https://api.test/api/workspaces');
  });

  it('leaves the URL alone when the base is empty', () => {
    // This is the dev-server case: /api/** is proxied, so no prefix is wanted.
    setApiBaseUrl('');

    expectRewrite('/api/workspaces', '/api/workspaces');
  });

  it('ignores URLs that are not api paths', () => {
    setApiBaseUrl('https://api.test');

    expectRewrite('/assets/logo.svg', '/assets/logo.svg');
    expectRewrite('https://cdn.test/x.png', 'https://cdn.test/x.png');
  });

  it('does not match a path that merely starts with the letters api', () => {
    setApiBaseUrl('https://api.test');

    expectRewrite('/apiary/thing', '/apiary/thing');
  });

  it('preserves the query string', () => {
    setApiBaseUrl('https://api.test');

    expectRewrite(
      '/api/me/issues/list?limit=25',
      'https://api.test/api/me/issues/list?limit=25',
    );
  });
});
