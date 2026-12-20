import { HttpErrorResponse } from '@angular/common/http';

export function apiErrorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  const response = error as HttpErrorResponse | undefined;
  // A server fault's message isn't written for the person using the app.
  if (!response || response.status >= 500) return fallback;

  const body = response.error as { message?: unknown } | undefined;
  const message = body?.message;

  return typeof message === 'string' && message.length > 0 ? message : fallback;
}

/** The first message for each item of a list field the server found invalid. */
export function apiListErrors(error: unknown, field: string, items: string[]) {
  const body = (error as HttpErrorResponse | null)?.error as
    { errors?: Record<string, string[]> } | undefined;

  return items.flatMap((item, index) => {
    const reason = body?.errors?.[`${field}.${index}`]?.[0];

    return reason ? [{ item, reason }] : [];
  });
}
