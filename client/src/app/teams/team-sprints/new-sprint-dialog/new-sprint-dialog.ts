import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { provideIcons } from '@ng-icons/core';
import { lucideX } from '@ng-icons/lucide';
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
import { apiErrorMessage } from '../../../libs/utils';
import { DateSelection } from '../../../libs/ui/date-selection/date-selection';
import { SprintStatusSelection } from '../../../libs/ui/sprint-status-selection/sprint-status-selection';

const EMPTY_SPRINT: {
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
  selector: 'vel-new-sprint-dialog',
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
  ],
  templateUrl: './new-sprint-dialog.html',
  styleUrl: './new-sprint-dialog.css',
  providers: [provideIcons({ lucideX })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewSprintDialog {
  private readonly sprintMutationService = inject(SprintMutation);

  private readonly dialog = viewChild.required(HlmDialog);

  readonly sprintModel = signal({ ...EMPTY_SPRINT });
  readonly selectedSprintStatusId = signal<string | null>(null);

  private readonly routeParams = params<{
    workspaceId: string;
    teamId: string;
  }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly teamId = computed(() => this.routeParams().teamId);

  readonly mutation = injectMutation(() => ({
    ...this.sprintMutationService.create(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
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
        title: this.sprintModel().title,
        description: this.sprintModel().description,
        startDate: this.sprintModel().startDate,
        endDate: this.sprintModel().endDate,
        capacity: this.sprintModel().capacity,
        sprintStatusId: this.selectedSprintStatusId() ?? undefined,
      },
      {
        onSuccess: () => {
          this.close();
          this.sprintForm().reset({ ...EMPTY_SPRINT });
          this.selectedSprintStatusId.set(null);
        },
        onError: (error) => toast.error(apiErrorMessage(error)),
      },
    );
  }
}
