import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { params } from '@signality/core';
import {
  injectMutation,
  injectQuery,
} from '@tanstack/angular-query-experimental';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { Session } from '@core/auth';
import { retryExceptClientErrors } from '@core/config';
import { UserMutation } from '@core/mutations';
import { CurrentUserQuery } from '@core/queries';
import { apiErrorMessage } from '@_shared/utils';

type View =
  | 'loading'
  | 'signIn'
  | 'confirm'
  | 'done'
  | 'invalid'
  | 'unavailable';

@Component({
  selector: 'vel-confirm-email',
  imports: [HlmCardImports, HlmButtonImports, RouterLink],
  templateUrl: './confirm-email.html',
  styleUrl: './confirm-email.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmEmail {
  private readonly router = inject(Router);
  private readonly session = inject(Session);
  private readonly currentUserQuery = inject(CurrentUserQuery);
  private readonly userMutationService = inject(UserMutation);

  private readonly routeParams = params<{ token: string }>();
  readonly token = computed(() => this.routeParams().token ?? '');

  private readonly meQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMe(),
    retry: retryExceptClientErrors,
  }));
  readonly me = this.meQuery.data;

  readonly changeQuery = injectQuery(() => ({
    ...this.currentUserQuery.getEmailChange(this.token()),
    enabled: this.me() !== undefined && this.token() !== '',
  }));
  readonly change = this.changeQuery.data;

  readonly confirmMutation = injectMutation(() => ({
    ...this.userMutationService.confirmEmailChange(),
  }));

  readonly view = computed<View>(() => {
    if (!this.me()) {
      if (!this.meQuery.isError()) return 'loading';

      return hasStatus(this.meQuery.error(), 401) ? 'signIn' : 'unavailable';
    }

    if (this.changeQuery.isError()) {
      return hasStatus(this.changeQuery.error(), 404)
        ? 'invalid'
        : 'unavailable';
    }

    const change = this.change();
    if (!change) return 'loading';

    return change.email === this.me()?.email ? 'done' : 'confirm';
  });

  readonly confirmError = computed(() => {
    const error = this.confirmMutation.error();

    return error ? apiErrorMessage(error) : null;
  });

  confirm() {
    this.confirmMutation.mutate(this.token(), {
      onSuccess: (user) => {
        toast.success(`Your email is now ${user.email}`);
        void this.router.navigate(['/workspaces']);
      },
    });
  }

  retry() {
    void (this.me() ? this.changeQuery : this.meQuery).refetch();
  }

  async switchAccount() {
    await this.session.logout();

    void this.router.navigate(['/login'], {
      queryParams: { confirmEmail: this.token() },
    });
  }
}

function hasStatus(error: unknown, status: number): boolean {
  return error instanceof HttpErrorResponse && error.status === status;
}
