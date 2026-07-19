import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { provideIcons } from '@ng-icons/core';
import { lucidePencil, lucideX } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import {
  form,
  FormField,
  FormRoot,
  minLength,
  required,
} from '@angular/forms/signals';
import { whitespace } from '../../../libs/validators';
import { SprintMutation } from '../../../libs/mutations';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { params } from '@signality/core';
import { toast } from '@spartan-ng/brain/sonner';
import { UpdateSprintRequest } from '../../../libs/types';
import { apiErrorMessage } from '../../../libs/utils';
import { DateSelection } from '../../../libs/ui/date-selection/date-selection';
import { SprintStatusSelection } from '../../../libs/ui/sprint-status-selection/sprint-status-selection';
import { HlmTooltip } from "@spartan-ng/helm/tooltip";

@Component({
  selector: 'vel-edit-sprint-dialog',
  imports: [
    HlmButtonImports,
    HlmDialogImports,
    HlmIconImports,
    HlmInputImports,
    HlmLabelImports,
    HlmFieldImports,
    FormField,
    FormRoot,
    DateSelection,
    SprintStatusSelection,
    HlmTooltip
],
  templateUrl: './edit-sprint-dialog.html',
  styleUrl: './edit-sprint-dialog.css',
  providers: [provideIcons({ lucidePencil, lucideX })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EditSprintDialog {
  private readonly sprintMutationService = inject(SprintMutation);

  private readonly dialog = viewChild.required(HlmDialog);

  readonly sprintId = input.required<string>();
  readonly sprintTitle = input.required<string>();
  readonly sprintDescription = input.required<string>();
  readonly sprintStartDate = input<string | null>(null);
  readonly sprintEndDate = input<string | null>(null);
  readonly sprintCapacity = input<number | null>(null);
  readonly sprintStatusId = input<string | null>(null);

  readonly sprintModel = linkedSignal(() => ({
    title: this.sprintTitle(),
    description: this.sprintDescription(),
    startDate: this.sprintStartDate(),
    endDate: this.sprintEndDate(),
    capacity: this.sprintCapacity(),
  }));
  // Sprint status is managed via the controlled sprint-status-selection
  // (its default-status effect fights signal-forms), not through the form.
  readonly selectedSprintStatusId = linkedSignal(() => this.sprintStatusId());

  private readonly routeParams = params<{
    workspaceId: string;
    teamId: string;
  }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly teamId = computed(() => this.routeParams().teamId);

  readonly mutation = injectMutation(() => ({
    ...this.sprintMutationService.update(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
      this.sprintId(),
    ),
  }));

  readonly sprintForm = form(this.sprintModel, (schemaPath) => {
    required(schemaPath.title, {
      message: 'Title is required',
    });
    minLength(schemaPath.title, 3, {
      message: 'Title must be at least 3 characters',
    });
    whitespace(schemaPath.title, {
      message: 'Title cannot be an empty space',
    });
  });

  readonly titleChanged = computed(() => {
    return this.sprintForm.title().value() !== this.sprintTitle().trim();
  });
  readonly descriptionChanged = computed(() => {
    return (
      this.sprintForm.description().value() !==
      this.sprintDescription().trim()
    );
  });
  readonly startDateChanged = computed(() => {
    return this.sprintForm.startDate().value() !== this.sprintStartDate();
  });
  readonly endDateChanged = computed(() => {
    return this.sprintForm.endDate().value() !== this.sprintEndDate();
  });
  readonly capacityChanged = computed(() => {
    return this.sprintForm.capacity().value() !== this.sprintCapacity();
  });
  readonly sprintStatusChanged = computed(() => {
    return this.selectedSprintStatusId() !== this.sprintStatusId();
  });
  readonly valueChanged = computed(() => {
    return (
      this.titleChanged() ||
      this.descriptionChanged() ||
      this.startDateChanged() ||
      this.endDateChanged() ||
      this.capacityChanged() ||
      this.sprintStatusChanged()
    );
  });

  open() {
    this.dialog().open();
  }

  close() {
    this.dialog().close(undefined, 0);
  }

  submit(event: SubmitEvent) {
    event.preventDefault();

    if (this.sprintForm().invalid() || !this.valueChanged()) return;

    const payload: UpdateSprintRequest = {};
    if (this.titleChanged()) payload.title = this.sprintForm.title().value();
    if (this.descriptionChanged()) {
      payload.description = this.sprintForm.description().value();
    }
    if (this.startDateChanged()) {
      payload.startDate = this.sprintForm.startDate().value();
    }
    if (this.endDateChanged()) {
      payload.endDate = this.sprintForm.endDate().value();
    }
    if (this.capacityChanged()) {
      payload.capacity = this.sprintForm.capacity().value();
    }
    if (this.sprintStatusChanged() && this.selectedSprintStatusId()) {
      payload.sprintStatusId = this.selectedSprintStatusId()!;
    }

    this.mutation.mutate(payload, {
      onSuccess: () => this.close(),
      onError: (error) => toast.error(apiErrorMessage(error)),
    });
  }
}
