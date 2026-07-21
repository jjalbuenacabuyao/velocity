import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { provideIcons } from '@ng-icons/core';
import { lucideChevronRight, lucideX } from '@ng-icons/lucide';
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
import { injectMutation } from '@tanstack/angular-query-experimental';
import { params } from '@signality/core';
import { PriorityLevelSelection } from '@_shared/ui-widgets/priority-level-selection/priority-level-selection';
import { DateSelection } from '@_shared/ui-widgets/date-selection/date-selection';
import { TeamSelection } from '@_shared/ui-widgets/team-selection/team-selection';
import { Team } from '@_shared/types';

const EMPTY_PROJECT: {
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
  selector: 'vel-new-project-dialog',
  imports: [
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
  templateUrl: './new-project-dialog.html',
  styleUrl: './new-project-dialog.css',
  providers: [provideIcons({ lucideX, lucideChevronRight })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewProjectDialog {
  private readonly projectMutationService = inject(ProjectMutation);

  private readonly dialog = viewChild.required(HlmDialog);

  // When provided, constrains the team picker (e.g. the sidebar "+" passes only
  // the teams the user may create projects in).
  readonly teams = input<Team[] | null>(null);

  readonly projectModel = signal({ ...EMPTY_PROJECT });

  private readonly routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly mutation = injectMutation(() => ({
    ...this.projectMutationService.create(this.workspaceId() ?? ''),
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

  open() {
    this.dialog().open();
  }

  close() {
    this.dialog().close(undefined, 0);
  }

  submit(event: SubmitEvent) {
    event.preventDefault();

    this.mutation.mutate(
      {
        name: this.projectModel().name,
        description: this.projectModel().description,
        priorityLevelId: this.projectModel().priorityLevelId,
        startDate: this.projectModel().startDate,
        dueDate: this.projectModel().dueDate,
        teamId: this.projectModel().teamId,
      },
      {
        onSuccess: () => {
          this.close();
          this.projectForm().reset({ ...EMPTY_PROJECT });
        },
      },
    );
  }
}
