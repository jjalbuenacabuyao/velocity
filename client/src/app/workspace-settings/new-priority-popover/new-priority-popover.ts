import { Component, computed, inject, input, signal } from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  minLength,
  required,
} from '@angular/forms/signals';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus } from '@ng-icons/lucide';
import type { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { PriorityLevelMutation } from '../../libs/mutations';
import { generateLexicographicalOrder } from '../../libs/utils';
import { whitespace } from '../../libs/validators';
import { params } from '@signality/core';
import { PriorityIconSelect } from '../priority-icon-select/priority-icon-select';
import { ColorSelect } from '../../libs/ui/color-select/color-select';

@Component({
  selector: 'vel-new-priority-popover',
  imports: [
    HlmPopoverImports,
    HlmButtonImports,
    HlmFieldImports,
    HlmInputImports,
    NgIcon,
    FormField,
    FormRoot,
    PriorityIconSelect,
    ColorSelect,
  ],
  templateUrl: './new-priority-popover.html',
  styleUrl: './new-priority-popover.css',
  viewProviders: [provideIcons({ lucidePlus })],
})
export class NewPriorityPopover {
  private priorityLevelMutationService = inject(PriorityLevelMutation);

  // Order of the last priority level, so a new one appends after it.
  readonly lastOrder = input<string | null>(null);

  readonly EMPTY_MODEL = {
    name: '',
    icon: 'chevrons-up-down',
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
      required(schemaPath.icon, {
        message: 'Icon is required',
      });
      required(schemaPath.color, {
        message: 'Color is required',
      });
    },
    {
      submission: {
        action: async () => {
          if (this.form().invalid()) return;

          this.priorityLevelMutation.mutate(
            {
              name: this.form.name().value(),
              icon: this.form.icon().value(),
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
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly priorityLevelMutation = injectMutation(() => ({
    ...this.priorityLevelMutationService.create(this.workspaceId()!),
  }));

  clearForm() {
    this.form().reset({ ...this.EMPTY_MODEL });
  }
}
