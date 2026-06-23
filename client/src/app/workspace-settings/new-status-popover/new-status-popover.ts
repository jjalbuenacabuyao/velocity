import { Component, input, signal } from '@angular/core';
import { form, minLength, required, FormField, FormRoot } from '@angular/forms/signals';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { whitespace } from '../../libs/validators';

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
  readonly statusTypeName = input.required<string>();
  readonly statusTypeId = input.required<string>();

  readonly model = signal({
    name: '',
  });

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
          // Implement add status
        },
      },
    },
  );
}
