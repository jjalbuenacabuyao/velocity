import { Component, computed, inject, input, signal } from '@angular/core';
import type { BrnDialogState } from '@spartan-ng/brain/dialog';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { SprintStatusMutation } from '@core/mutations';
import { lucidePencil } from '@ng-icons/lucide';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import {
  form,
  FormField,
  minLength,
  required,
  FormRoot,
} from '@angular/forms/signals';
import { whitespace } from '@_shared/validators';
import { injectMutation } from '@tanstack/angular-query';
import { HlmInput } from '@spartan-ng/helm/input';
import { params } from '@signality/core';
import { ColorSelect } from '@_shared/ui-widgets/color-select/color-select';
import { UpdateSprintStatusRequest } from '@_shared/types';

@Component({
  selector: 'vel-edit-sprint-status-popover',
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
  templateUrl: './edit-sprint-status-popover.html',
  styleUrl: './edit-sprint-status-popover.css',
  viewProviders: [provideIcons({ lucidePencil })],
})
export class EditSprintStatusPopover {
  private sprintStatusMutationService = inject(SprintStatusMutation);

  readonly sprintStatusName = input.required<string>();
  readonly sprintStatusId = input.required<string>();
  readonly sprintStatusColor = input.required<string>();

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
          if (
            !this.sprintStatusId() ||
            this.sprintStatusId() === '' ||
            this.form().invalid()
          )
            return;

          const payload: UpdateSprintStatusRequest = {};
          if (this.nameChanged()) payload.name = this.form.name().value();
          if (this.colorChanged()) payload.color = this.form.color().value();

          if (Object.keys(payload).length === 0) return;

          this.sprintStatusMutation.mutate(payload, {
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

  private routeParams = params<{ workspaceId: string }>();
  readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly sprintStatusMutation = injectMutation(() => ({
    ...this.sprintStatusMutationService.update(
      this.workspaceId()!,
      this.sprintStatusId(),
    ),
  }));

  onStateChange(state: BrnDialogState) {
    this.popoverState.set(state);
    if (state !== 'open') return;

    const values = {
      name: this.sprintStatusName(),
      color: this.sprintStatusColor(),
    };
    this.initial.set(values);
    this.form().reset(values);
  }
}
