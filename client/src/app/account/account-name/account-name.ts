import { Component, inject, input, linkedSignal } from '@angular/core';
import {
  form,
  FormField,
  maxLength,
  required,
  SchemaPath,
} from '@angular/forms/signals';
import { injectMutation } from '@tanstack/angular-query';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { UserMutation } from '@core/mutations';
import { UpdateNameRequest } from '@_shared/types';
import { apiErrorMessage } from '@_shared/utils';
import { whitespace } from '@_shared/validators';

const MAX_LENGTH = 255;

function nameRules(path: SchemaPath<string>, label: string) {
  required(path, { message: `${label} is required` });
  whitespace(path, { message: `${label} must not be a whitespace` });
  maxLength(path, MAX_LENGTH, {
    message: `${label} must be at most ${MAX_LENGTH} characters`,
  });
}

@Component({
  selector: 'vel-account-name',
  imports: [FormField, HlmFieldImports, HlmInputImports],
  templateUrl: './account-name.html',
})
export class AccountName {
  private readonly userMutation = inject(UserMutation);

  readonly firstName = input.required<string>();
  readonly lastName = input.required<string>();

  private readonly model = linkedSignal<UpdateNameRequest>(() => ({
    firstName: this.firstName(),
    lastName: this.lastName(),
  }));
  protected readonly nameForm = form(this.model, (path) => {
    nameRules(path.firstName, 'First name');
    nameRules(path.lastName, 'Last name');
  });

  private readonly mutation = injectMutation(() =>
    this.userMutation.updateName(),
  );

  protected commit(event: Event) {
    event.preventDefault();
    (event.target as HTMLElement).blur();
  }

  /** Saves on leaving both fields, not on going from one to the other. */
  protected onFocusOut(event: FocusEvent) {
    const fields = event.currentTarget as HTMLElement;
    if (fields.contains(event.relatedTarget as Node | null)) return;

    this.save();
  }

  private save() {
    const { firstName, lastName } = this.model();
    const isSame =
      firstName === this.firstName() && lastName === this.lastName();
    if (isSame || this.nameForm().invalid()) return;

    this.mutation.mutate(
      { firstName, lastName },
      {
        onError: (error) =>
          toast.error(apiErrorMessage(error, 'Couldn’t save your name')),
      },
    );
  }
}
