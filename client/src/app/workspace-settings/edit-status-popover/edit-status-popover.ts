import {
  Component,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { StatusMutation } from '../../libs/mutations';
import { lucidePencil } from '@ng-icons/lucide';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import {
  form,
  FormField,
  minLength,
  required,
  FormRoot,
} from '@angular/forms/signals';
import { whitespace } from '../../libs/validators';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { HlmInput } from '@spartan-ng/helm/input';
import { params } from '@signality/core';

@Component({
  selector: 'vel-edit-status-popover',
  imports: [
    HlmPopoverImports,
    HlmButtonImports,
    NgIcon,
    HlmFieldImports,
    FormField,
    FormRoot,
    HlmInput,
  ],
  templateUrl: './edit-status-popover.html',
  styleUrl: './edit-status-popover.css',
  viewProviders: [provideIcons({ lucidePencil })],
})
export class EditStatusPopover {
  private statusMutationService = inject(StatusMutation);

  readonly statusName = input.required<string>();
  readonly statusId = input.required<string>();

  readonly model = linkedSignal(() => ({
    name: this.statusName(),
  }));

  form = form(
    this.model,
    (schemaPath) => {
      required(schemaPath.name, {
        message: 'Name is required',
      });
      minLength(schemaPath.name, 3, {
        message: 'Must be greater than 3 characters',
      });
      whitespace(schemaPath.name, {
        message: 'Must not be a whitespace',
      });
    },
    {
      submission: {
        action: async () => {
          if (
            !this.statusId() ||
            this.statusId() === '' ||
            this.form().invalid()
          )
            return;

          this.statusMutation.mutate({
            name: this.form.name().value(),
          });
        },
      },
    },
  );

  readonly valueChanged = computed(() => {
    return this.form.name().value() !== this.statusName().trim();
  });

  private routeParams = params<{ workspaceId: string }>();
  readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly statusMutation = injectMutation(() => ({
    ...this.statusMutationService.update(this.workspaceId()!, this.statusId()),
  }));
}
