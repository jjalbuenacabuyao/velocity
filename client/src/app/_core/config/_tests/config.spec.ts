import { HttpErrorResponse } from '@angular/common/http';
import { retryExceptClientErrors, STALE_TIME } from '@core/config';

describe('STALE_TIME', () => {
  it('is two minutes, expressed in milliseconds', () => {
    expect(STALE_TIME).toBe(120_000);
  });
});

describe('retryExceptClientErrors', () => {
  const serverError = new HttpErrorResponse({ status: 500 });
  const notFound = new HttpErrorResponse({ status: 404 });

  it('retries a transient server error up to three times', () => {
    expect(retryExceptClientErrors(0, serverError)).toBe(true);
    expect(retryExceptClientErrors(2, serverError)).toBe(true);
  });

  it('stops after the third failure', () => {
    expect(retryExceptClientErrors(3, serverError)).toBe(false);
    expect(retryExceptClientErrors(10, serverError)).toBe(false);
  });

  it('never retries a 4xx, so a 404 surfaces immediately', () => {
    expect(retryExceptClientErrors(0, notFound)).toBe(false);
    expect(
      retryExceptClientErrors(0, new HttpErrorResponse({ status: 400 })),
    ).toBe(false);
    expect(
      retryExceptClientErrors(0, new HttpErrorResponse({ status: 403 })),
    ).toBe(false);
    expect(
      retryExceptClientErrors(0, new HttpErrorResponse({ status: 499 })),
    ).toBe(false);
  });

  it('retries either side of the 4xx band', () => {
    expect(
      retryExceptClientErrors(0, new HttpErrorResponse({ status: 399 })),
    ).toBe(true);
    expect(
      retryExceptClientErrors(0, new HttpErrorResponse({ status: 500 })),
    ).toBe(true);
  });

  it('retries non-HTTP errors, such as a dropped connection', () => {
    expect(retryExceptClientErrors(0, new Error('network down'))).toBe(true);
  });
});
