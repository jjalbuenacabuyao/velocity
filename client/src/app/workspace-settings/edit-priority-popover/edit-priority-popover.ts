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
import { PriorityLevelMutation } from '@core/mutations';
import { whitespace } from '@_shared/validators';
import { params } from '@signality/core';
import { PriorityIconSelect } from '../priority-icon-select/priority-icon-select';
import { UpdatePriorityLevelRequest } from '@_shared/types';
import { ColorSelect } from '@_shared/ui-widgets/color-select/color-select';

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
    PriorityIconSelect,
    ColorSelect,
  ],
  templateUrl: './edit-priority-popover.html',
  styleUrl: './edit-priority-popover.css',
  viewProviders: [provideIcons({ lucidePencil })],
})
export class EditPriorityPopover {
  private priorityLevelMutationService = inject(PriorityLevelMutation);

  readonly priorityLevelId = input.required<string>();
  readonly priorityLevelName = input.required<string>();
  readonly priorityLevelIcon = input.required<string>();
  readonly priorityLevelColor = input.required<string>();

  readonly popoverState = signal<BrnDialogState | null>(null);

  // What the popover opened with. The inputs change while a save is tried, and
  // change back if it is refused, which must not undo what was typed.
  private readonly initial = signal({
    name: '',
    icon: '',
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
          if (
            !this.priorityLevelId() ||
            this.priorityLevelId() === '' ||
            this.form().invalid()
          ) {
            return;
          }

          const payload: UpdatePriorityLevelRequest = {};
          if (this.nameChanged()) payload.name = this.form.name().value();
          if (this.iconChanged()) payload.icon = this.form.icon().value();
          if (this.colorChanged()) payload.color = this.form.color().value();

          if (Object.keys(payload).length === 0) return;

          this.priorityLevelMutation.mutate(payload, {
            onSuccess: () => this.popoverState.set('closed'),
          });
        },
      },
    },
  );

  readonly nameChanged = computed(() => {
    return this.form.name().value() !== this.initial().name.trim();
  });
  readonly iconChanged = computed(() => {
    return this.form.icon().value() !== this.initial().icon;
  });
  readonly colorChanged = computed(() => {
    return this.form.color().value() !== this.initial().color;
  });
  readonly valueChanged = computed(() => {
    return this.nameChanged() || this.iconChanged() || this.colorChanged();
  });

  private readonly routeParams = params<{ workspaceId: string }>();
  readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly priorityLevelMutation = injectMutation(() => ({
    ...this.priorityLevelMutationService.update(
      this.workspaceId()!,
      this.priorityLevelId(),
    ),
  }));

  onStateChange(state: BrnDialogState) {
    this.popoverState.set(state);
    if (state !== 'open') return;

    const values = {
      name: this.priorityLevelName(),
      icon: this.priorityLevelIcon(),
      color: this.priorityLevelColor(),
    };
    this.initial.set(values);
    this.form().reset(values);
  }
}
