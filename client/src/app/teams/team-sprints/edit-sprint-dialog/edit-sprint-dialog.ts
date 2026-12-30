import {
  Component,
  computed,
  inject,
  input,
  output,
  signal,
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
import { whitespace } from '@_shared/validators';
import { SprintMutation } from '@core/mutations';
import { injectMutation } from '@tanstack/angular-query';
import { params } from '@signality/core';
import { toast } from '@spartan-ng/brain/sonner';
import { UpdateSprintRequest } from '@_shared/types';
import { apiErrorMessage } from '@_shared/utils';
import { toPlainText } from '@_shared/pipes/plain-text-pipe';
import { DateSelection } from '@_shared/ui-widgets/date-selection/date-selection';
import { SprintStatusSelection } from '@_shared/ui-widgets/sprint-status-selection/sprint-status-selection';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { LoadError } from '@_shared/ui-widgets/load-error/load-error';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';

const NO_VALUES: {
  title: string;
  description: string;
  startDate: string | null;
  endDate: string | null;
  capacity: number | null;
} = {
  title: '',
  description: '',
  startDate: null,
  endDate: null,
  capacity: null,
};

@Component({
  selector: 'vel-edit-sprint-dialog',
  imports: [
    LoadError,
    HlmSkeletonImports,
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
    HlmTooltip,
  ],
  templateUrl: './edit-sprint-dialog.html',
  styleUrl: './edit-sprint-dialog.css',
  providers: [provideIcons({ lucidePencil, lucideX })],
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
  readonly triggerClass = input('hover:bg-background');

  readonly opened = output();
  readonly closed = output();
  // Left to the page, which asks first when it starts or finishes the sprint.
  readonly statusPicked = output<string>();

  // What the dialog opened with. The inputs change while a save is tried, and
  // change back if it is refused, which must not undo what was typed.
  protected readonly initial = signal({
    ...NO_VALUES,
    sprintStatusId: null as string | null,
  });
  readonly sprintModel = signal(NO_VALUES);
  readonly selectedSprintStatusId = signal<string | null>(null);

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
    return this.sprintForm.title().value() !== this.initial().title.trim();
  });
  readonly descriptionChanged = computed(() => {
    return (
      this.sprintForm.description().value() !==
      this.initial().description.trim()
    );
  });
  readonly startDateChanged = computed(() => {
    return this.sprintForm.startDate().value() !== this.initial().startDate;
  });
  readonly endDateChanged = computed(() => {
    return this.sprintForm.endDate().value() !== this.initial().endDate;
  });
  readonly capacityChanged = computed(() => {
    return this.sprintForm.capacity().value() !== this.initial().capacity;
  });
  readonly sprintStatusChanged = computed(() => {
    return this.selectedSprintStatusId() !== this.initial().sprintStatusId;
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
    const values = {
      title: this.sprintTitle(),
      // Formatting is lost only if this one-line field is then edited.
      description: toPlainText(this.sprintDescription()),
      startDate: this.sprintStartDate(),
      endDate: this.sprintEndDate(),
      capacity: this.sprintCapacity(),
    };
    this.initial.set({ ...values, sprintStatusId: this.sprintStatusId() });
    this.sprintForm().reset(values);
    this.selectedSprintStatusId.set(this.sprintStatusId());
    this.opened.emit();
    this.dialog().open();
  }

  close() {
    this.dialog().close();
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

    if (Object.keys(payload).length === 0) {
      this.finishSaving();
      return;
    }

    this.mutation.mutate(payload, {
      onSuccess: () => this.finishSaving(),
      onError: (error) => toast.error(apiErrorMessage(error)),
    });
  }

  private finishSaving() {
    const statusId = this.selectedSprintStatusId();
    const statusChanged = this.sprintStatusChanged();

    this.close();
    if (statusId && statusChanged) this.statusPicked.emit(statusId);
  }
}
