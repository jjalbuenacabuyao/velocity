import { Component, computed, inject, input, signal } from '@angular/core';
import {
  form,
  minLength,
  required,
  FormField,
  FormRoot,
} from '@angular/forms/signals';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { whitespace } from '../../libs/validators';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { StatusMutation } from '../../libs/mutations';
import type { BrnDialogState } from '@spartan-ng/brain/dialog';
import { params } from '@signality/core';

@Component({
  selector: 'vel-new-status-popover',
  imports: [
    HlmPopoverImports,
    HlmButtonImports,
    HlmFieldImports,
    HlmInputImports,
    NgIcon,
    FormField,
    FormRoot,
  ],
  templateUrl: './new-status-popover.html',
  styleUrl: './new-status-popover.css',
  viewProviders: [provideIcons({ lucidePlus })],
})
export class NewStatusPopover {
  private statusMutationService = inject(StatusMutation);

  readonly statusTypeName = input.required<string>();
  readonly statusTypeId = input.required<string>();

  readonly EMPTY_MODEL = {
    name: '',
  };

  readonly model = signal({ ...this.EMPTY_MODEL });
  readonly popoverState = signal<BrnDialogState | null>(null);

  readonly form = form(
    this.model,
    (schemaPath) => {
      required(schemaPath.name, {
        message: 'Name is required',
      });
      minLength(schemaPath.name, 3, {
        message: 'Must be at least 3 characters',
      });
      whitespace(schemaPath.name, {
        message: 'Name must not be whitespaces',
      });
    },
    {
      submission: {
        action: async () => {
          if (
            this.statusTypeId() === null ||
            this.statusTypeId() === '' ||
            this.form().invalid()
          )
            return;

          this.statusMutation.mutate(
            {
              name: this.form.name().value(),
              statusTypeId: this.statusTypeId(),
            },
            {
              onSuccess: () => {
                this.popoverState.set('closed');
                this.clearForm();
              },
            },
          );
        },
      },
    },
  );

  private routeParams = params<{ workspaceId: string }>();
  private workspaceId = computed(() => this.routeParams().workspaceId);

  readonly statusMutation = injectMutation(() => ({
    ...this.statusMutationService.create(this.workspaceId()!),
  }));

  clearForm() {
    this.form().reset({ ...this.EMPTY_MODEL });
  }
}
