import {
  Component,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  minLength,
  required,
} from '@angular/forms/signals';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePencil } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { TagColorSelect } from '../tag-color-select/tag-color-select';
import { TagMutation } from '../../libs/mutations';
import { whitespace } from '../../libs/validators';
import { params } from '@signality/core';
import { UpdateTagRequest } from '../../libs/types';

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
    TagColorSelect,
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

  readonly model = linkedSignal(() => ({
    name: this.tagName(),
    color: this.tagColor(),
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

          this.tagMutation.mutate(payload);
        },
      },
    },
  );

  readonly nameChanged = computed(() => {
    return this.form.name().value() !== this.tagName().trim();
  });
  readonly colorChanged = computed(() => {
    return this.form.color().value() !== this.tagColor();
  });
  readonly valueChanged = computed(() => {
    return this.nameChanged() || this.colorChanged();
  });

  private readonly routeParams = params<{ workspaceId: string }>();
  readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly tagMutation = injectMutation(() => ({
    ...this.tagMutationService.update(this.workspaceId()!, this.tagId()),
  }));
}
