import { HttpErrorResponse } from '@angular/common/http';
import { apiErrorMessage } from '../api-error';

const DEFAULT_FALLBACK = 'Something went wrong. Please try again.';

describe('apiErrorMessage', () => {
  it('surfaces the server-supplied message', () => {
    const error = new HttpErrorResponse({
      status: 409,
      error: { message: 'A status with that name already exists' },
    });

    expect(apiErrorMessage(error)).toBe(
      'A status with that name already exists',
    );
  });

  it('falls back when the body carries no message', () => {
    expect(apiErrorMessage(new HttpErrorResponse({ status: 500 }))).toBe(
      DEFAULT_FALLBACK,
    );
    expect(
      apiErrorMessage(new HttpErrorResponse({ status: 500, error: {} })),
    ).toBe(DEFAULT_FALLBACK);
  });

  it('falls back when the message is empty or not a string', () => {
    expect(
      apiErrorMessage(
        new HttpErrorResponse({ status: 400, error: { message: '' } }),
      ),
    ).toBe(DEFAULT_FALLBACK);
    expect(
      apiErrorMessage(
        new HttpErrorResponse({
          status: 400,
          error: { message: { nested: true } },
        }),
      ),
    ).toBe(DEFAULT_FALLBACK);
  });

  it('falls back for values that are not error responses at all', () => {
    expect(apiErrorMessage(undefined)).toBe(DEFAULT_FALLBACK);
    expect(apiErrorMessage(null)).toBe(DEFAULT_FALLBACK);
    expect(apiErrorMessage(new Error('boom'))).toBe(DEFAULT_FALLBACK);
    expect(apiErrorMessage('a bare string')).toBe(DEFAULT_FALLBACK);
  });

  it('uses a caller-supplied fallback', () => {
    expect(apiErrorMessage(undefined, 'Could not save the sprint')).toBe(
      'Could not save the sprint',
    );
  });
});
