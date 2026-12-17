import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideX } from '@ng-icons/lucide';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import {
  injectMutation,
  injectQuery,
} from '@tanstack/angular-query-experimental';
import { DateTime } from 'luxon';
import { InvitationMutation } from '@core/mutations';
import { InvitationQuery } from '@core/queries';
import { Invitation } from '@_shared/types';
import { apiErrorMessage } from '@_shared/utils';

// The invitations that haven't been accepted yet, for the workspace or, when
// given a team, for that team. Whoever may send them may resend and cancel.
@Component({
  selector: 'vel-pending-invitations',
  imports: [HlmButtonImports, NgIcon],
  templateUrl: './pending-invitations.html',
  styleUrl: './pending-invitations.css',
  providers: [provideIcons({ lucideX })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PendingInvitations {
  private readonly invitationQuery = inject(InvitationQuery);
  private readonly invitationMutation = inject(InvitationMutation);

  // Empty until Angular binds it: the query reads it as it is created.
  readonly workspaceId = input<string>('');
  readonly teamId = input<string>();

  readonly invitationsQuery = injectQuery(() => ({
    ...this.invitationQuery.list(this.workspaceId(), this.teamId()),
    enabled: this.workspaceId() !== '',
  }));
  readonly invitations = this.invitationsQuery.data;

  readonly resendMutation = injectMutation(() => ({
    ...this.invitationMutation.resend(this.workspaceId(), this.teamId()),
  }));
  readonly cancelMutation = injectMutation(() => ({
    ...this.invitationMutation.cancel(this.workspaceId(), this.teamId()),
  }));

  expiry(invitation: Invitation) {
    const expiresAt = DateTime.fromISO(invitation.expiresAt);
    const days = expiresAt.diffNow('days').days;

    if (days <= 0) return `Expired ${expiresAt.toRelative()}`;
    // toRelative() rounds down, so a fresh week-long invitation read "6 days".
    if (days > 1) return `Expires in ${Math.ceil(days)} days`;

    return `Expires ${expiresAt.toRelative()}`;
  }

  resend(invitation: Invitation) {
    this.resendMutation.mutate(
      { id: invitation.id },
      {
        onSuccess: () =>
          toast.success(`Invitation sent to ${invitation.email}`),
        onError: (error) => toast.error(apiErrorMessage(error)),
      },
    );
  }

  cancel(invitation: Invitation) {
    this.cancelMutation.mutate(
      { id: invitation.id },
      { onError: (error) => toast.error(apiErrorMessage(error)) },
    );
  }
}
