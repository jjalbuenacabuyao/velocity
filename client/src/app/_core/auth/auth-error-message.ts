import { HttpErrorResponse } from '@angular/common/http';

/** The server's own wording when it refused the input, otherwise `fallback`. */
export function authErrorMessage(error: unknown, fallback: string): string {
  const refused =
    error instanceof HttpErrorResponse && [422, 429].includes(error.status);

  return (refused && error.error?.message) || fallback;
}
