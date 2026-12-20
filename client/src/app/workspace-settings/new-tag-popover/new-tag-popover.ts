import { Component, computed, inject, signal, viewChild } from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  minLength,
  required,
} from '@angular/forms/signals';
import { injectMutation, QueryClient } from '@tanstack/angular-query';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus } from '@ng-icons/lucide';
import type { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { TagMutation } from '@core/mutations';
import { whitespace } from '@_shared/validators';
import { params } from '@signality/core';
import { TagQuery } from '@core/queries';
import { isNameTaken } from '@_shared/utils';
import { DuplicateNameAlertDialog } from '@_shared/ui-widgets/duplicate-name-alert-dialog/duplicate-name-alert-dialog';
import { ColorSelect } from '@_shared/ui-widgets/color-select/color-select';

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
    ColorSelect,
    DuplicateNameAlertDialog,
  ],
  templateUrl: './new-tag-popover.html',
  styleUrl: './new-tag-popover.css',
  viewProviders: [provideIcons({ lucidePlus })],
})
export class NewTagPopover {
  private readonly queryService = inject(TagQuery);
  private readonly queryClient = inject(QueryClient);
  private tagMutationService = inject(TagMutation);

  private readonly duplicateDialog = viewChild.required(
    DuplicateNameAlertDialog,
  );
  protected readonly pendingRequest = signal<
    Parameters<typeof this.tagMutation.mutate>[0] | null
  >(null);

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

          const request = {
            name: this.form.name().value(),
            color: this.form.color().value(),
          };

          if (await this.isDuplicate(request.name)) {
            this.pendingRequest.set(request);
            this.duplicateDialog().open();
            return;
          }

          this.create(request);
        },
      },
    },
  );

  private routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly tagMutation = injectMutation(() => ({
    ...this.tagMutationService.create(this.workspaceId()!),
  }));

  protected createPending() {
    const request = this.pendingRequest();
    if (request) this.create(request);
  }

  private create(request: Parameters<typeof this.tagMutation.mutate>[0]) {
    this.tagMutation.mutate(request, {
      onSuccess: () => {
        this.popoverState.set('closed');
        this.clearForm();
      },
    });
  }

  private async isDuplicate(name: string) {
    const options = this.queryService.getWorkspaceTags(this.workspaceId()!);
    // Fetched anew, so that names other people added count too.
    const existing = await this.queryClient
      .fetchQuery({ ...options, staleTime: 0 })
      .catch(() => this.queryClient.getQueryData(options.queryKey) ?? []);

    return isNameTaken(name, existing);
  }

  clearForm() {
    this.form().reset({ ...this.EMPTY_MODEL });
  }
}
