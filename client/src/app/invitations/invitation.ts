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
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { Session } from '@core/auth';
import { InvitationMutation } from '@core/mutations';
import { CurrentUserQuery, InvitationQuery } from '@core/queries';
import { apiErrorMessage, invitationDestination } from '@_shared/utils';

type View =
  | 'loading'
  | 'invalid'
  | 'unavailable'
  | 'accept'
  | 'wrongAccount'
  | 'create'
  | 'signIn';

@Component({
  selector: 'vel-invitation-page',
  imports: [HlmCardImports, HlmButtonImports, RouterLink],
  templateUrl: './invitation.html',
  styleUrl: './invitation.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvitationPage {
  private readonly router = inject(Router);
  private readonly session = inject(Session);
  private readonly invitationQuery = inject(InvitationQuery);
  private readonly invitationMutation = inject(InvitationMutation);
  private readonly currentUserQuery = inject(CurrentUserQuery);

  private readonly routeParams = params<{ token: string }>();
  readonly token = computed(() => this.routeParams().token ?? '');

  readonly previewQuery = injectQuery(() => ({
    ...this.invitationQuery.preview(this.token()),
    enabled: this.token() !== '',
  }));
  readonly preview = this.previewQuery.data;

  // Only someone who is signed in has a current user to compare with.
  private readonly meQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMe(),
    enabled: this.preview()?.signedIn === true,
  }));

  readonly acceptMutation = injectMutation(() => ({
    ...this.invitationMutation.accept(),
  }));

  readonly view = computed<View>(() => {
    if (this.previewQuery.isError()) {
      const error = this.previewQuery.error();
      const notFound =
        error instanceof HttpErrorResponse && error.status === 404;

      return notFound ? 'invalid' : 'unavailable';
    }

    const preview = this.preview();
    if (!preview) return 'loading';
    if (preview.status !== 'pending') return 'invalid';

    if (preview.signedIn) {
      const me = this.meQuery.data();
      if (!me) return 'loading';

      return me.email.toLowerCase() === preview.email.toLowerCase()
        ? 'accept'
        : 'wrongAccount';
    }

    return preview.hasAccount ? 'signIn' : 'create';
  });

  /** Why the link doesn't work, for an invitation that was found. */
  readonly invalidReason = computed(() => {
    switch (this.preview()?.status) {
      case 'expired':
        return 'This invitation has expired. Ask the person who invited you to send a new one.';
      case 'void':
        return 'This invitation was withdrawn. Ask the person who invited you to send a new one.';
      default:
        return 'This invitation link is no longer valid. It may have been used or cancelled.';
    }
  });

  /** What the card says about the address, for the view the visitor is in. */
  readonly body = computed(() => {
    const email = this.preview()?.email ?? '';

    switch (this.view()) {
      case 'accept':
        return `You're signed in as ${email}.`;
      case 'wrongAccount':
        return `This invitation was sent to ${email}, but you're signed in as someone else. Sign out to continue with the right account.`;
      case 'create':
        return `Create an account with ${email} to join.`;
      case 'signIn':
        return `Sign in with ${email} to join.`;
      default:
        return '';
    }
  });

  readonly acceptError = computed(() => {
    const error = this.acceptMutation.error();

    return error ? apiErrorMessage(error) : null;
  });

  accept() {
    this.acceptMutation.mutate(this.token(), {
      onSuccess: (accepted) => {
        void this.router.navigate(invitationDestination(accepted));
      },
    });
  }

  /** Leaves the wrong account, then returns to this invitation's own sign-in. */
  async switchAccount() {
    await this.session.logout();

    const page = this.preview()?.hasAccount ? '/login' : '/signup';
    void this.router.navigate([page], {
      queryParams: { invitation: this.token() },
    });
  }
}
