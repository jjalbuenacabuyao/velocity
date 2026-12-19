import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { CurrentUserQuery } from '@core/queries/current-user-query';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { catchError, throwError } from 'rxjs';

// A 401 while a user is cached means the session ended under us (it expired, or
// they signed out in another tab). With nothing cached it is only a guest being
// told so, which the route guards handle.
export const auth: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const queryClient = inject(QueryClient);
  const currentUserQuery = inject(CurrentUserQuery);

  return next(req).pipe(
    catchError((error) => {
      if (
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        queryClient.getQueryData(currentUserQuery.keys.me)
      ) {
        queryClient.clear();
        void router.navigate(['/login'], {
          queryParams: { returnUrl: router.url },
        });
      }

      return throwError(() => error);
    }),
  );
};
