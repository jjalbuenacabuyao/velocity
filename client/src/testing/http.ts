import { ProviderToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';

export function injectRepo<T>(token: ProviderToken<T>): {
  repo: T;
  http: HttpTestingController;
} {
  return {
    repo: TestBed.inject(token),
    http: TestBed.inject(HttpTestingController),
  };
}

export type ExpectedRequest = {
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  url: string;
  body?: unknown;
};

/**
 * Drives one repo call end to end: asserts the outgoing request, flushes a
 * response and resolves with what the repo returned.
 *
 * The repo methods use `lastValueFrom`, so they fire eagerly — call the repo
 * method first, then hand the pending promise here.
 */
export async function expectCall<T>(
  http: HttpTestingController,
  pending: Promise<T>,
  expected: ExpectedRequest,
  response: unknown = null,
): Promise<T> {
  const testRequest = http.expectOne(expected.url);

  expect(testRequest.request.method).toBe(expected.method);
  if ('body' in expected) {
    expect(testRequest.request.body).toEqual(expected.body);
  }

  testRequest.flush(response as never);

  return pending;
}
