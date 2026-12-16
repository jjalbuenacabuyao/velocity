import { Provider } from '@angular/core';
import { ActivatedRoute, convertToParamMap, Params } from '@angular/router';
import { BehaviorSubject } from 'rxjs';

/**
 * `params()` / `queryParams()` from @signality/core are thin wrappers over
 * `toSignal(inject(ActivatedRoute).params, { initialValue: snapshot.params })`,
 * so a fake ActivatedRoute is enough to drive them — no module mocking needed.
 *
 * List this AFTER the global `provideRouter([])` in a spec's `providers` so it
 * wins.
 */
export type RouteHarness = {
  provider: Provider;
  setParams(params: Params): void;
  setQueryParams(queryParams: Params): void;
};

export function routeHarness(
  params: Params = {},
  queryParams: Params = {},
): RouteHarness {
  const params$ = new BehaviorSubject<Params>(params);
  const queryParams$ = new BehaviorSubject<Params>(queryParams);

  const title$ = new BehaviorSubject<string | undefined>(undefined);

  const route = {
    params: params$,
    queryParams: queryParams$,
    // `title()` from @signality/core reads this; without it any component that
    // sets a document title throws on construction.
    title: title$,
    paramMap: params$.pipe(),
    queryParamMap: queryParams$.pipe(),
    snapshot: {
      params: params$.value,
      queryParams: queryParams$.value,
      paramMap: convertToParamMap(params$.value),
      queryParamMap: convertToParamMap(queryParams$.value),
      title: undefined,
      data: {},
      url: [],
    },
    parent: null,
    data: new BehaviorSubject({}),
  };

  return {
    provider: { provide: ActivatedRoute, useValue: route },
    setParams(next: Params) {
      route.snapshot.params = next;
      route.snapshot.paramMap = convertToParamMap(next);
      params$.next(next);
    },
    setQueryParams(next: Params) {
      route.snapshot.queryParams = next;
      route.snapshot.queryParamMap = convertToParamMap(next);
      queryParams$.next(next);
    },
  };
}

/** Shorthand for the common case where the spec never changes the params. */
export function provideRouteParams(
  params: Params = {},
  queryParams: Params = {},
): Provider {
  return routeHarness(params, queryParams).provider;
}
