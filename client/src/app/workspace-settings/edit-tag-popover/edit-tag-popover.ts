import { Component, computed, inject, input, signal } from '@angular/core';
import type { BrnDialogState } from '@spartan-ng/brain/dialog';
import {
  form,
  FormField,
  FormRoot,
  minLength,
  required,
} from '@angular/forms/signals';
import { injectMutation } from '@tanstack/angular-query';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePencil } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { ColorSelect } from '@_shared/ui-widgets/color-select/color-select';
import { TagMutation } from '@core/mutations';
import { whitespace } from '@_shared/validators';
import { params } from '@signality/core';
import { UpdateTagRequest } from '@_shared/types';

@Component({
  selector: 'vel-edit-tag-popover',
  imports: [
    HlmPopoverImports,
    HlmButtonImports,
    NgIcon,
    HlmFieldImports,
    FormField,
    FormRoot,
    HlmInput,
    ColorSelect,
  ],
  templateUrl: './edit-tag-popover.html',
  styleUrl: './edit-tag-popover.css',
  viewProviders: [provideIcons({ lucidePencil })],
})
export class EditTagPopover {
  private tagMutationService = inject(TagMutation);

  readonly tagId = input.required<string>();
  readonly tagName = input.required<string>();
  readonly tagColor = input.required<string>();

  readonly popoverState = signal<BrnDialogState | null>(null);

  // What the popover opened with. The inputs change while a save is tried, and
  // change back if it is refused, which must not undo what was typed.
  private readonly initial = signal({
    name: '',
    color: '',
  });
  readonly model = signal(this.initial());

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
      required(schemaPath.color, {
        message: 'Color is required',
      });
    },
    {
      submission: {
        action: async () => {
          if (!this.tagId() || this.tagId() === '' || this.form().invalid()) {
            return;
          }

          const payload: UpdateTagRequest = {};
          if (this.nameChanged()) payload.name = this.form.name().value();
          if (this.colorChanged()) payload.color = this.form.color().value();

          if (Object.keys(payload).length === 0) return;

          this.tagMutation.mutate(payload, {
            onSuccess: () => this.popoverState.set('closed'),
          });
        },
      },
    },
  );

  readonly nameChanged = computed(() => {
    return this.form.name().value() !== this.initial().name.trim();
  });
  readonly colorChanged = computed(() => {
    return this.form.color().value() !== this.initial().color;
  });
  readonly valueChanged = computed(() => {
    return this.nameChanged() || this.colorChanged();
  });

  private readonly routeParams = params<{ workspaceId: string }>();
  readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly tagMutation = injectMutation(() => ({
    ...this.tagMutationService.update(this.workspaceId()!, this.tagId()),
  }));

  onStateChange(state: BrnDialogState) {
    this.popoverState.set(state);
    if (state !== 'open') return;

    const values = {
      name: this.tagName(),
      color: this.tagColor(),
    };
    this.initial.set(values);
    this.form().reset(values);
  }
}
