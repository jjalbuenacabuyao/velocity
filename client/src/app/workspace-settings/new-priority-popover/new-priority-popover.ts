import {
  Component,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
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
import { PriorityLevelMutation } from '@core/mutations';
import { generateLexicographicalOrder } from '@_shared/utils';
import { whitespace } from '@_shared/validators';
import { params } from '@signality/core';
import { PriorityLevelQuery } from '@core/queries';
import { isNameTaken } from '@_shared/utils';
import { DuplicateNameAlertDialog } from '@_shared/ui-widgets/duplicate-name-alert-dialog/duplicate-name-alert-dialog';
import { PriorityIconSelect } from '../priority-icon-select/priority-icon-select';
import { ColorSelect } from '@_shared/ui-widgets/color-select/color-select';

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
    DuplicateNameAlertDialog,
  ],
  templateUrl: './new-priority-popover.html',
  styleUrl: './new-priority-popover.css',
  viewProviders: [provideIcons({ lucidePlus })],
})
export class NewPriorityPopover {
  private readonly queryService = inject(PriorityLevelQuery);
  private readonly queryClient = inject(QueryClient);
  private priorityLevelMutationService = inject(PriorityLevelMutation);

  readonly lastOrder = input<string | null>(null);

  private readonly duplicateDialog = viewChild.required(
    DuplicateNameAlertDialog,
  );
  protected readonly pendingRequest = signal<
    Parameters<typeof this.priorityLevelMutation.mutate>[0] | null
  >(null);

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

          const request = {
            name: this.form.name().value(),
            icon: this.form.icon().value(),
            color: this.form.color().value(),
            order: generateLexicographicalOrder(this.lastOrder(), null),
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

  readonly priorityLevelMutation = injectMutation(() => ({
    ...this.priorityLevelMutationService.create(this.workspaceId()!),
  }));

  protected createPending() {
    const request = this.pendingRequest();
    if (request) this.create(request);
  }

  private create(
    request: Parameters<typeof this.priorityLevelMutation.mutate>[0],
  ) {
    this.priorityLevelMutation.mutate(request, {
      onSuccess: () => {
        this.popoverState.set('closed');
        this.clearForm();
      },
    });
  }

  private async isDuplicate(name: string) {
    const options = this.queryService.getWorkspacePriorityLevels(
      this.workspaceId()!,
    );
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
