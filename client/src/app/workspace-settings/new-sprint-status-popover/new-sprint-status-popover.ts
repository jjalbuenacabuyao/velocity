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
import { SprintStatusMutation } from '../../libs/mutations';
import type { BrnDialogState } from '@spartan-ng/brain/dialog';
import { params } from '@signality/core';
import { SprintStatusType } from '../../libs/types';
import { ColorSelect } from '../../libs/ui/color-select/color-select';

@Component({
  selector: 'vel-new-sprint-status-popover',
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
  templateUrl: './new-sprint-status-popover.html',
  styleUrl: './new-sprint-status-popover.css',
  viewProviders: [provideIcons({ lucidePlus })],
})
export class NewSprintStatusPopover {
  private sprintStatusMutationService = inject(SprintStatusMutation);

  readonly sprintStatusTypeName = input.required<string>();
  readonly sprintStatusType = input.required<SprintStatusType>();
  // Order of the last sprint status in this type group, so a new one appends.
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

          this.sprintStatusMutation.mutate(
            {
              name: this.form.name().value(),
              sprintStatusType: this.sprintStatusType(),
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

  readonly sprintStatusMutation = injectMutation(() => ({
    ...this.sprintStatusMutationService.create(this.workspaceId()!),
  }));

  clearForm() {
    this.form().reset({ ...this.EMPTY_MODEL });
  }
}
