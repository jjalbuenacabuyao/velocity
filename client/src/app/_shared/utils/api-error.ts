import { HttpErrorResponse } from '@angular/common/http';

export function apiErrorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  const body = (error as HttpErrorResponse | undefined)?.error;
  const message = (body as { error?: unknown } | undefined)?.error;

  return typeof message === 'string' && message.length > 0 ? message : fallback;
}
