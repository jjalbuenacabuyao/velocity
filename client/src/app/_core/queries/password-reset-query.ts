import { inject, Service } from '@angular/core';
import { queryOptions } from '@tanstack/angular-query-experimental';
import { AuthRepo } from '@core/api/auth-repo';
import { retryExceptClientErrors, STALE_TIME } from '@core/config';

@Service()
export class PasswordResetQuery {
  private readonly authRepo = inject(AuthRepo);

  readonly keys = {
    link: (token: string, email: string) => ['password-reset', token, email],
  };

  link(token: string, email: string) {
    return queryOptions({
      queryKey: this.keys.link(token, email),
      queryFn: () => this.authRepo.checkResetLink(token, email),
      retry: retryExceptClientErrors,
      staleTime: STALE_TIME,
    });
  }
}
