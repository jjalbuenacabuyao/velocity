import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import {
  email,
  form,
  FormField,
  FormRoot,
  required,
} from '@angular/forms/signals';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideUserPlus, lucideX } from '@ng-icons/lucide';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { HlmSelectImports } from '@spartan-ng/helm/select';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { InvitationMutation } from '@core/mutations';
import { InvitationRole } from '@_shared/types';
import { apiErrorMessage } from '@_shared/utils';
import { whitespace } from '@_shared/validators';

const EMPTY_INVITATION = { email: '' };

// A button that opens a dialog to invite an email address, to the workspace or,
// when given a team, to that team. The invited role is chosen from `roles`.
@Component({
  selector: 'vel-invite-dialog',
  imports: [
    HlmButtonImports,
    HlmDialogImports,
    HlmFieldImports,
    HlmIconImports,
    HlmInputImports,
    HlmLabelImports,
    HlmSelectImports,
    NgIcon,
    FormField,
    FormRoot,
  ],
  templateUrl: './invite-dialog.html',
  styleUrl: './invite-dialog.css',
  providers: [provideIcons({ lucideUserPlus, lucideX })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InviteDialog {
  private readonly invitationMutation = inject(InvitationMutation);

  // Empty until Angular binds it: the mutation reads it as it is created.
  readonly workspaceId = input<string>('');
  readonly teamId = input<string>();
  readonly roles = input.required<InvitationRole[]>();

  private readonly dialog = viewChild.required(HlmDialog);

  readonly invitationModel = signal({ ...EMPTY_INVITATION });
  readonly role = signal<InvitationRole>('member');

  readonly invitationForm = form(this.invitationModel, (schemaPath) => {
    required(schemaPath.email, { message: 'Email is required' });
    whitespace(schemaPath.email, { message: 'Email cannot be an empty space' });
    email(schemaPath.email, { message: 'Please enter a valid email' });
  });

  readonly description = computed(() =>
    this.teamId()
      ? "Send an invitation by email. They'll join the workspace as a member too if they aren't in it yet."
      : 'Send an invitation by email. If they have no account yet, they can create one from the link.',
  );

  readonly mutation = injectMutation(() => ({
    ...this.invitationMutation.send(this.workspaceId(), this.teamId()),
  }));

  readonly errorMessage = computed(() => {
    const error = this.mutation.error();

    return error ? apiErrorMessage(error) : null;
  });

  open() {
    // The mutation outlives the dialog portal, so clear the previous attempt's
    // error before reopening.
    this.mutation.reset();
    this.role.set('member');
    this.dialog().open();
  }

  close() {
    this.dialog().close(undefined, 0);
  }

  setRole(role: InvitationRole | null | undefined) {
    if (role) this.role.set(role);
  }

  submit(event: SubmitEvent) {
    event.preventDefault();

    if (this.invitationForm().invalid()) return;

    const address = this.invitationModel().email.trim();

    this.mutation.mutate(
      { email: address, role: this.role() },
      {
        onSuccess: () => {
          toast.success(`Invitation sent to ${address}`);
          this.close();
          this.invitationForm().reset({ ...EMPTY_INVITATION });
        },
      },
    );
  }
}
