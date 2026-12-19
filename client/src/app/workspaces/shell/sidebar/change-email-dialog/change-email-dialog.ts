import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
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
import {
  injectMutation,
  injectQuery,
} from '@tanstack/angular-query-experimental';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { UserMutation } from '@core/mutations';
import { CurrentUserQuery } from '@core/queries';
import { PasswordToggle } from '@_shared/ui-widgets/password-toggle/password-toggle';
import { apiErrorMessage } from '@_shared/utils';

const EMPTY_CHANGE = { email: '', password: '' };

@Component({
  selector: 'vel-change-email-dialog',
  imports: [
    HlmButtonImports,
    HlmDialogImports,
    HlmFieldImports,
    HlmInputImports,
    HlmInputGroupImports,
    PasswordToggle,
    FormField,
    FormRoot,
  ],
  templateUrl: './change-email-dialog.html',
  styleUrl: './change-email-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChangeEmailDialog {
  private readonly userMutationService = inject(UserMutation);
  private readonly currentUserQuery = inject(CurrentUserQuery);

  private readonly dialog = viewChild.required(HlmDialog);

  private readonly meQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMe(),
  }));
  readonly currentEmail = computed(() => this.meQuery.data()?.email ?? '');

  readonly mutation = injectMutation(() => ({
    ...this.userMutationService.requestEmailChange(),
  }));

  readonly sentTo = computed(() =>
    this.mutation.isSuccess() ? this.mutation.variables()?.email : undefined,
  );

  readonly errorMessage = computed(() => {
    const error = this.mutation.error();

    return error ? apiErrorMessage(error) : null;
  });

  readonly changeModel = signal({ ...EMPTY_CHANGE });

  readonly changeForm = form(this.changeModel, (schemaPath) => {
    required(schemaPath.email, { message: 'Email is required' });
    email(schemaPath.email, { message: 'Please enter a valid email' });
    required(schemaPath.password, { message: 'Password is required' });
  });

  protected readonly showPassword = signal(false);

  open() {
    this.mutation.reset();
    this.changeForm().reset({ ...EMPTY_CHANGE });
    this.showPassword.set(false);
    this.dialog().open();
  }

  close() {
    this.dialog().close(undefined, 0);
  }

  submit(event: SubmitEvent) {
    event.preventDefault();

    if (this.changeForm().invalid() || this.mutation.isPending()) return;

    const { email, password } = this.changeModel();

    this.mutation.mutate({ email: email.trim().toLowerCase(), password });
  }
}
