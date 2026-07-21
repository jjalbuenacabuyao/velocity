import {
  HttpErrorResponse,
  HttpInterceptorFn,
  HttpRequest,
} from '@angular/common/http';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { supabase } from '@core/auth';

function withToken(req: HttpRequest<unknown>, token: string | undefined) {
  return token
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;
}

// Attaches the current Supabase access token (getSession refreshes it on-demand
// when near/at expiry). If a request still comes back 401 — e.g. the token
// expired in-flight — force one refresh and retry, so the session self-heals
// without bouncing the user to the login page.
export const auth: HttpInterceptorFn = (req, next) =>
  from(supabase.auth.getSession()).pipe(
    switchMap(({ data }) => {
      const token = data.session?.access_token;

      return next(withToken(req, token)).pipe(
        catchError((error) => {
          if (
            !(error instanceof HttpErrorResponse) ||
            error.status !== 401 ||
            !token
          ) {
            return throwError(() => error);
          }

          return from(supabase.auth.refreshSession()).pipe(
            switchMap(({ data: refreshed }) => {
              const newToken = refreshed.session?.access_token;

              return newToken && newToken !== token
                ? next(withToken(req, newToken))
                : throwError(() => error);
            }),
          );
        }),
      );
    }),
  );
