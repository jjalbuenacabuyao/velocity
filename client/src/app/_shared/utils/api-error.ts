import { HttpErrorResponse } from '@angular/common/http';

/**
 * Extracts the human-readable message from a failed API call. The backend
 * returns errors as `{ "error": "..." }`, surfaced by `HttpClient` under
 * `HttpErrorResponse.error.error`. Falls back to a generic message.
 */
export function apiErrorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  const body = (error as HttpErrorResponse | undefined)?.error;
  const message = (body as { error?: unknown } | undefined)?.error;

  return typeof message === 'string' && message.length > 0 ? message : fallback;
}
