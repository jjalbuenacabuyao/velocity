import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { form, FormField, FormRoot, minLength, required } from '@angular/forms/signals';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePencil } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { PriorityLevelMutation } from '../../libs/mutations';
import { RouteParams } from '../../libs/store';
import { whitespace } from '../../libs/validators';

@Component({
  selector: 'vel-edit-priority-popover',
  imports: [
    HlmPopoverImports,
    HlmButtonImports,
    NgIcon,
    HlmFieldImports,
    FormField,
    FormRoot,
    HlmInput,
  ],
  templateUrl: './edit-priority-popover.html',
  styleUrl: './edit-priority-popover.css',
  viewProviders: [provideIcons({ lucidePencil })],
})
export class EditPriorityPopover {
  private priorityLevelMutationService = inject(PriorityLevelMutation);
  private routeParams = inject(RouteParams);

  readonly priorityLevelId = input.required<string>();
  readonly priorityLevelName = input.required<string>();

  readonly model = linkedSignal(() => ({
    name: this.priorityLevelName(),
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
            !this.priorityLevelId() ||
            this.priorityLevelId() === '' ||
            this.form().invalid()
          ) {
            return;
          }

          this.priorityLevelMutation.mutate({
            name: this.form.name().value(),
          });
        },
      },
    },
  );

  readonly valueChanged = computed(() => {
    return this.form.name().value() !== this.priorityLevelName().trim();
  });

  readonly workspaceId = this.routeParams.workspaceId;

  readonly priorityLevelMutation = injectMutation(() => ({
    ...this.priorityLevelMutationService.update(this.workspaceId()!, this.priorityLevelId()),
  }));
}
