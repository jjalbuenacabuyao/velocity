import { Component, computed, inject, signal, viewChild } from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  minLength,
  required,
  validate,
} from '@angular/forms/signals';
import { injectMutation, injectQuery } from '@tanstack/angular-query';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { UserMutation } from '@core/mutations';
import { CurrentUserQuery } from '@core/queries';
import { PasswordToggle } from '@_shared/ui-widgets/password-toggle/password-toggle';
import { apiErrorMessage } from '@_shared/utils';
import { showFormErrors } from '@_shared/utils/show-form-errors';

const EMPTY_CHANGE = { current: '', password: '', confirmation: '' };

@Component({
  selector: 'vel-change-password-dialog',
  imports: [
    FormField,
    FormRoot,
    HlmButtonImports,
    HlmDialogImports,
    HlmFieldImports,
    HlmInputGroupImports,
    PasswordToggle,
  ],
  templateUrl: './change-password-dialog.html',
})
export class ChangePasswordDialog {
  private readonly userMutation = inject(UserMutation);
  private readonly currentUserQuery = inject(CurrentUserQuery);

  private readonly dialog = viewChild.required(HlmDialog);

  private readonly meQuery = injectQuery(() => this.currentUserQuery.getMe());
  protected readonly email = computed(() => this.meQuery.data()?.email ?? '');

  protected readonly mutation = injectMutation(() =>
    this.userMutation.changePassword(),
  );
  protected readonly errorMessage = computed(() => {
    const error = this.mutation.error();

    return error ? apiErrorMessage(error) : null;
  });

  private readonly model = signal({ ...EMPTY_CHANGE });
  protected readonly changeForm = form(
    this.model,
    (path) => {
      required(path.current, { message: 'Current password is required' });
      required(path.password, { message: 'New password is required' });
      minLength(path.password, 8, {
        message: 'Password must be at least 8 characters',
      });
      validate(path.confirmation, ({ value, valueOf }) =>
        value() === valueOf(path.password)
          ? null
          : { kind: 'passwordMismatch', message: 'Passwords do not match' },
      );
    },
    {
      submission: {
        action: async () => this.submit(),
        onInvalid: (form) => showFormErrors(form),
      },
    },
  );

  protected readonly showPasswords = signal(false);
  protected readonly fields = [
    {
      id: 'current-password',
      label: 'Current password',
      autocomplete: 'current-password',
      field: this.changeForm.current,
    },
    {
      id: 'new-password',
      label: 'New password',
      autocomplete: 'new-password',
      field: this.changeForm.password,
    },
    {
      id: 'confirm-new-password',
      label: 'Confirm new password',
      autocomplete: 'new-password',
      field: this.changeForm.confirmation,
    },
  ] as const;

  open() {
    this.mutation.reset();
    this.changeForm().reset({ ...EMPTY_CHANGE });
    this.showPasswords.set(false);
    this.dialog().open();
  }

  protected close() {
    this.dialog().close();
  }

  private submit() {
    if (this.mutation.isPending()) return;

    const { current, password, confirmation } = this.model();
    this.mutation.mutate(
      {
        current_password: current,
        password,
        password_confirmation: confirmation,
      },
      {
        onSuccess: () => {
          this.close();
          toast.success('Password changed. Other devices are signed out.');
        },
      },
    );
  }
}
