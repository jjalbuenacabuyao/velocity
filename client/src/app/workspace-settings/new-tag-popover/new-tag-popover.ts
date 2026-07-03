import { Component, computed, inject, signal } from '@angular/core';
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
import { TagMutation } from '../../libs/mutations';
import { whitespace } from '../../libs/validators';
import { params } from '@signality/core';
import { TagColorSelect } from '../tag-color-select/tag-color-select';

@Component({
  selector: 'vel-new-tag-popover',
  imports: [
    HlmPopoverImports,
    HlmButtonImports,
    HlmFieldImports,
    HlmInputImports,
    NgIcon,
    FormField,
    FormRoot,
    TagColorSelect,
  ],
  templateUrl: './new-tag-popover.html',
  styleUrl: './new-tag-popover.css',
  viewProviders: [provideIcons({ lucidePlus })],
})
export class NewTagPopover {
  private tagMutationService = inject(TagMutation);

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

          this.tagMutation.mutate(
            {
              name: this.form.name().value(),
              color: this.form.color().value(),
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

  readonly tagMutation = injectMutation(() => ({
    ...this.tagMutationService.create(this.workspaceId()!),
  }));

  clearForm() {
    this.form().reset({ ...this.EMPTY_MODEL });
  }
}
