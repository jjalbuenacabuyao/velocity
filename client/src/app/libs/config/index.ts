import { HttpErrorResponse } from '@angular/common/http';

export const STALE_TIME = 2 * 60 * 1000; // 2 minutes

// Retry transient failures but not 4xx client errors (e.g. a 404 for a
// nonexistent resource), so not-found states surface immediately instead of
// after several backed-off retries.
export const retryExceptClientErrors = (
  failureCount: number,
  error: Error,
): boolean =>
  !(
    error instanceof HttpErrorResponse &&
    error.status >= 400 &&
    error.status < 500
  ) && failureCount < 3;
