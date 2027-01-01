import {
  booleanAttribute,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  maxLength,
  required,
} from '@angular/forms/signals';
import { injectMutation } from '@tanstack/angular-query';
import { NgIcon } from '@ng-icons/core';
import { lucidePencil, lucidePlus } from '@ng-icons/lucide';
import type { BrnDialogState } from '@spartan-ng/brain/dialog';
import type { BrnPopoverAlign } from '@spartan-ng/brain/popover';
import { ButtonVariants, HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { MilestoneMutation } from '@core/mutations';
import { ProjectMilestone, SaveMilestoneRequest } from '@_shared/types';
import { DateSelection } from '@_shared/ui-widgets/date-selection/date-selection';
import { nextControlId } from '@_shared/utils/control-id';
import { showFormErrors } from '@_shared/utils/show-form-errors';
import { whitespace } from '@_shared/validators';

/** Adds a milestone to the project, or changes the one it is given. */
@Component({
  selector: 'vel-milestone-popover',
  imports: [
    DateSelection,
    FormField,
    FormRoot,
    HlmButtonImports,
    HlmFieldImports,
    HlmInputImports,
    HlmPopoverImports,
    NgIcon,
  ],
  templateUrl: './milestone-popover.html',
})
export class MilestonePopover {
  readonly workspaceId = input.required<string>();
  readonly projectId = input.required<string>();
  readonly milestone = input<ProjectMilestone>();
  readonly align = input<BrnPopoverAlign>('end');
  /** The look of the button that adds one. */
  readonly variant = input<ButtonVariants['variant']>('ghost');
  /** Shows only its icon on phones. */
  readonly compact = input(false, { transform: booleanAttribute });

  private readonly milestoneMutation = inject(MilestoneMutation);

  protected readonly addIcon = lucidePlus;
  protected readonly editIcon = lucidePencil;
  protected readonly nameId = nextControlId('milestone-name');

  protected readonly heading = computed(() =>
    this.milestone() ? 'Edit milestone' : 'New milestone',
  );

  protected readonly popoverState = signal<BrnDialogState | null>(null);
  private readonly model = signal<SaveMilestoneRequest>({
    name: '',
    dueDate: null,
  });
  protected readonly form = form(
    this.model,
    (schema) => {
      required(schema.name, { message: 'Name is required' });
      whitespace(schema.name, { message: 'Name is required' });
      maxLength(schema.name, 255, { message: 'Name is too long' });
    },
    {
      submission: {
        action: async () => this.save(),
        onInvalid: (form) => showFormErrors(form),
      },
    },
  );

  protected readonly saveMutation = injectMutation(() =>
    this.milestoneMutation.save(
      this.workspaceId(),
      this.projectId(),
      this.milestone()?.id,
    ),
  );

  protected onStateChange(state: BrnDialogState) {
    this.popoverState.set(state);
    if (state !== 'open') return;

    const milestone = this.milestone();
    this.form().reset({
      name: milestone?.name ?? '',
      dueDate: milestone?.dueDate ?? null,
    });
  }

  private save() {
    if (this.saveMutation.isPending()) return;

    this.saveMutation.mutate(this.model(), {
      onSuccess: () => this.popoverState.set('closed'),
    });
  }
}
