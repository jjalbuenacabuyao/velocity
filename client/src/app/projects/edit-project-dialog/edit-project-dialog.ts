import {
  Component,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { provideIcons } from '@ng-icons/core';
import { lucideChevronRight, lucidePencil, lucideX } from '@ng-icons/lucide';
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
import { ProjectMutation } from '@core/mutations';
import { injectMutation } from '@tanstack/angular-query';
import { params } from '@signality/core';
import { UpdateProjectRequest } from '@_shared/types';
import { PriorityLevelSelection } from '@_shared/ui-widgets/priority-level-selection/priority-level-selection';
import { DateSelection } from '@_shared/ui-widgets/date-selection/date-selection';
import { TeamSelection } from '@_shared/ui-widgets/team-selection/team-selection';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { LoadError } from '@_shared/ui-widgets/load-error/load-error';

const NO_VALUES: {
  name: string;
  description: string;
  priorityLevelId: string | null;
  startDate: string | null;
  dueDate: string | null;
  teamId: string;
} = {
  name: '',
  description: '',
  priorityLevelId: null,
  startDate: null,
  dueDate: null,
  teamId: '',
};

@Component({
  selector: 'vel-edit-project-dialog',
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
    PriorityLevelSelection,
    DateSelection,
    TeamSelection,
  ],
  templateUrl: './edit-project-dialog.html',
  styleUrl: './edit-project-dialog.css',
  providers: [provideIcons({ lucideChevronRight, lucidePencil, lucideX })],
})
export class EditProjectDialog {
  private readonly projectMutationService = inject(ProjectMutation);

  private readonly dialog = viewChild.required(HlmDialog);

  readonly projectId = input.required<string>();
  readonly projectName = input.required<string>();
  readonly projectDescription = input.required<string>();
  readonly projectPriorityLevelId = input<string | null>(null);
  readonly projectStartDate = input<string | null>(null);
  readonly projectDueDate = input<string | null>(null);
  readonly projectTeamId = input<string | null>(null);

  // What the dialog opened with. The inputs change while a save is tried, and
  // change back if it is refused, which must not undo what was typed.
  protected readonly initial = signal(NO_VALUES);
  readonly projectModel = signal(NO_VALUES);

  private readonly routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly mutation = injectMutation(() => ({
    ...this.projectMutationService.update(
      this.workspaceId() ?? '',
      this.projectId(),
    ),
  }));

  readonly projectForm = form(this.projectModel, (schemaPath) => {
    required(schemaPath.name, {
      message: 'Name is required',
    });
    minLength(schemaPath.name, 3, {
      message: 'Name must be at least 3 characters',
    });
    whitespace(schemaPath.name, {
      message: 'Name cannot be an empty space',
    });

    required(schemaPath.description, {
      message: 'Description is required',
    });
    minLength(schemaPath.description, 3, {
      message: 'Description must be at least 3 characters',
    });
    whitespace(schemaPath.description, {
      message: 'Description cannot be an empty space',
    });

    required(schemaPath.teamId, {
      message: 'Team is required',
    });
  });

  readonly nameChanged = computed(() => {
    return this.projectForm.name().value() !== this.initial().name.trim();
  });
  readonly descriptionChanged = computed(() => {
    return (
      this.projectForm.description().value() !==
      this.initial().description.trim()
    );
  });
  readonly priorityLevelIdChanged = computed(() => {
    return (
      this.projectForm.priorityLevelId().value() !==
      this.initial().priorityLevelId
    );
  });
  readonly startDateChanged = computed(() => {
    return this.projectForm.startDate().value() !== this.initial().startDate;
  });
  readonly dueDateChanged = computed(() => {
    return this.projectForm.dueDate().value() !== this.initial().dueDate;
  });
  readonly teamIdChanged = computed(() => {
    return this.projectForm.teamId().value() !== this.initial().teamId;
  });
  readonly valueChanged = computed(() => {
    return (
      this.nameChanged() ||
      this.descriptionChanged() ||
      this.priorityLevelIdChanged() ||
      this.startDateChanged() ||
      this.dueDateChanged() ||
      this.teamIdChanged()
    );
  });

  open() {
    const values = {
      name: this.projectName(),
      description: this.projectDescription(),
      priorityLevelId: this.projectPriorityLevelId(),
      startDate: this.projectStartDate(),
      dueDate: this.projectDueDate(),
      teamId: this.projectTeamId() ?? '',
    };
    this.initial.set(values);
    this.projectForm().reset(values);
    this.dialog().open();
  }

  close() {
    this.dialog().close();
  }

  submit(event: SubmitEvent) {
    event.preventDefault();

    if (this.projectForm().invalid() || !this.valueChanged()) return;

    const payload: UpdateProjectRequest = {};
    if (this.nameChanged()) payload.name = this.projectForm.name().value();
    if (this.descriptionChanged()) {
      payload.description = this.projectForm.description().value();
    }
    if (this.priorityLevelIdChanged()) {
      payload.priorityLevelId = this.projectForm.priorityLevelId().value();
    }
    if (this.startDateChanged()) {
      payload.startDate = this.projectForm.startDate().value();
    }
    if (this.dueDateChanged()) {
      payload.dueDate = this.projectForm.dueDate().value();
    }
    if (this.teamIdChanged()) {
      payload.teamId = this.projectForm.teamId().value();
    }

    this.mutation.mutate(payload, {
      onSuccess: () => this.close(),
    });
  }
}
