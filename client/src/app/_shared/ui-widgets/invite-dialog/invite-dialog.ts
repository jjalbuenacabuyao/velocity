import {
  Component,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { form, FormField, FormRoot } from '@angular/forms/signals';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideUserPlus, lucideX } from '@ng-icons/lucide';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { HlmSelectImports } from '@spartan-ng/helm/select';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { injectMutation } from '@tanstack/angular-query';
import { InvitationMutation } from '@core/mutations';
import { InvitationRole } from '@_shared/types';
import { apiErrorMessage, apiListErrors, parseEmails } from '@_shared/utils';
import { emailList } from '@_shared/validators';

const EMPTY_INVITATION = { emails: '' };
// The server's limit for one send.
const MAX_EMAILS = 20;

@Component({
  selector: 'vel-invite-dialog',
  imports: [
    HlmButtonImports,
    HlmDialogImports,
    HlmFieldImports,
    HlmIconImports,
    HlmLabelImports,
    HlmSelectImports,
    HlmTextareaImports,
    NgIcon,
    FormField,
    FormRoot,
  ],
  templateUrl: './invite-dialog.html',
  styleUrl: './invite-dialog.css',
  providers: [provideIcons({ lucideUserPlus, lucideX })],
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
    emailList(schemaPath.emails, MAX_EMAILS);
  });

  readonly emails = computed(() => parseEmails(this.invitationModel().emails));

  readonly description = computed(() =>
    this.teamId()
      ? "Send invitations by email. Anyone who isn't in the workspace yet joins it as a member too."
      : 'Send invitations by email. Anyone without an account can create one from their link.',
  );

  readonly mutation = injectMutation(() => ({
    ...this.invitationMutation.send(this.workspaceId(), this.teamId()),
  }));

  private readonly rejected = computed(() =>
    apiListErrors(
      this.mutation.error(),
      'emails',
      this.mutation.variables()?.emails ?? [],
    ).map(({ item, reason }) => ({ email: item, reason })),
  );

  // Addresses still in the box that the server skipped or found invalid.
  readonly refused = computed(() =>
    [...(this.mutation.data()?.skipped ?? []), ...this.rejected()].filter(
      ({ email }) => this.emails().includes(email),
    ),
  );

  readonly errorMessage = computed(() => {
    const error = this.mutation.error();

    return error && this.rejected().length === 0
      ? apiErrorMessage(error)
      : null;
  });

  open() {
    // Addresses left over from a send aren't a draft worth keeping.
    if (this.mutation.data()) {
      this.invitationForm().reset({ ...EMPTY_INVITATION });
    }
    // The mutation outlives the dialog portal, so clear the previous attempt's
    // result before reopening.
    this.mutation.reset();
    this.role.set('member');
    this.dialog().open();
  }

  close() {
    this.dialog().close();
  }

  setRole(role: InvitationRole | null | undefined) {
    if (role) this.role.set(role);
  }

  submit(event: SubmitEvent) {
    event.preventDefault();

    if (this.invitationForm().invalid()) return;

    this.mutation.mutate(
      { emails: this.emails(), role: this.role() },
      {
        onSuccess: ({ sent, skipped }) => {
          if (sent.length > 0) {
            toast.success(
              sent.length === 1
                ? `Invitation sent to ${sent[0].email}`
                : `${sent.length} invitations sent`,
            );
          }

          if (skipped.length === 0) {
            this.close();
            this.invitationForm().reset({ ...EMPTY_INVITATION });
            return;
          }

          this.invitationModel.set({
            emails: skipped.map(({ email }) => email).join(', '),
          });
        },
      },
    );
  }
}
