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
import { generateLexicographicalOrder } from '../../libs/utils';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { StatusMutation } from '../../libs/mutations';
import type { BrnDialogState } from '@spartan-ng/brain/dialog';
import { params } from '@signality/core';
import { StatusType } from '../../libs/types';
import { ColorSelect } from '../../libs/ui/color-select/color-select';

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
    ColorSelect,
  ],
  templateUrl: './new-status-popover.html',
  styleUrl: './new-status-popover.css',
  viewProviders: [provideIcons({ lucidePlus })],
})
export class NewStatusPopover {
  private statusMutationService = inject(StatusMutation);

  readonly statusTypeName = input.required<string>();
  readonly statusType = input.required<StatusType>();
  // Order of the last status in this type group, so a new one appends after it.
  readonly lastOrder = input<string | null>(null);

  readonly EMPTY_MODEL = {
    name: '',
    color: 'blue',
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
      required(schemaPath.color, {
        message: 'Color is required',
      });
    },
    {
      submission: {
        action: async () => {
          if (this.form().invalid()) return;

          this.statusMutation.mutate(
            {
              name: this.form.name().value(),
              statusType: this.statusType(),
              color: this.form.color().value(),
              order: generateLexicographicalOrder(this.lastOrder(), null),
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
