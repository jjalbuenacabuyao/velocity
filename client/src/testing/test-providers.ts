import { EnvironmentProviders, Provider } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { makeTestQueryClient } from './query';

/**
 * Providers merged into the TestBed root module for every spec, wired up via the
 * `providersFile` option on the `test` target in angular.json.
 *
 * The goal is that a spec only has to provide what it actually wants to assert
 * on — the plumbing every component drags in (HTTP, router, query client) is
 * always present, and always inert.
 */
const providers: (Provider | EnvironmentProviders)[] = [
  // Safety net: with the testing backend installed globally, no spec can ever
  // perform a real XHR, not even an untouched boilerplate one. Note there are
  // deliberately no interceptors here, so repo specs assert raw `/api/...` URLs.
  provideHttpClient(),
  provideHttpClientTesting(),

  // Gives every spec an ActivatedRoute — `params()`/`queryParams()` from
  // @signality/core read it — and a Router so RouterLink compiles. Specs that
  // need real params override ActivatedRoute via `provideRouteParams()`.
  provideRouter([]),

  // A *fresh* client per TestBed injector (i.e. per test), so cache and
  // in-flight mutation state can never leak between specs. This matters because
  // the Angular unit-test builder runs with `isolate: false` by default, so
  // module state is shared across every spec in a worker.
  { provide: QueryClient, useFactory: () => makeTestQueryClient() },
];

export default providers;
