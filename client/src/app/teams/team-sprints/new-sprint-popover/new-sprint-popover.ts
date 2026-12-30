import {
  booleanAttribute,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import type { BrnDialogState } from '@spartan-ng/brain/dialog';
import type { BrnPopoverAlign } from '@spartan-ng/brain/popover';
import { Router } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronRight, lucidePlus } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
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
import { Sprint } from '@_shared/types';
import { apiErrorMessage } from '@_shared/utils';
import { DateSelection } from '@_shared/ui-widgets/date-selection/date-selection';
import { SprintStatusSelection } from '@_shared/ui-widgets/sprint-status-selection/sprint-status-selection';
import { TeamSelection } from '@_shared/ui-widgets/team-selection/team-selection';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { LoadError } from '@_shared/ui-widgets/load-error/load-error';
import { showFormErrors } from '@_shared/utils/show-form-errors';

const EMPTY_SPRINT: {
  title: string;
  description: string;
  startDate: string | null;
  endDate: string | null;
  capacity: number | null;
  teamId: string;
} = {
  title: '',
  description: '',
  startDate: null,
  endDate: null,
  capacity: null,
  teamId: '',
};

@Component({
  selector: 'vel-new-sprint-popover',
  imports: [
    LoadError,
    HlmSkeletonImports,
    HlmButtonImports,
    HlmPopoverImports,
    NgIcon,
    HlmIconImports,
    HlmInputImports,
    HlmLabelImports,
    HlmFieldImports,
    FormField,
    FormRoot,
    DateSelection,
    SprintStatusSelection,
    TeamSelection,
  ],
  templateUrl: './new-sprint-popover.html',
  providers: [provideIcons({ lucidePlus, lucideChevronRight })],
})
export class NewSprintPopover {
  private readonly sprintMutationService = inject(SprintMutation);
  private readonly router = inject(Router);

  readonly align = input<BrnPopoverAlign>('end');
  // Off where something else opens the popover through `open`.
  readonly showTrigger = input(true, { transform: booleanAttribute });

  // Off where the page shows the new sprint itself.
  readonly opensCreated = input(true, { transform: booleanAttribute });
  readonly created = output<Sprint>();

  readonly popoverState = signal<BrnDialogState | null>(null);
  readonly anchor = signal<HTMLElement | null>(null);

  readonly sprintModel = signal({ ...EMPTY_SPRINT });
  readonly selectedSprintStatusId = signal<string | null>(null);

  private readonly routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly mutation = injectMutation(() => ({
    ...this.sprintMutationService.create(
      this.workspaceId() ?? '',
      this.sprintModel().teamId || '',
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

    required(schemaPath.teamId, {
      message: 'Team is required',
    });
  });

  open(anchor: HTMLElement) {
    this.anchor.set(anchor);
    this.popoverState.set('open');
  }

  onStateChange(state: BrnDialogState) {
    this.popoverState.set(state);
    // The team picks the mutation's cache key, so keep it until a save settles.
    if (state === 'closed' && !this.mutation.isPending()) this.reset();
  }

  reset() {
    this.sprintForm().reset({ ...EMPTY_SPRINT });
    this.selectedSprintStatusId.set(null);
  }

  submit(event: SubmitEvent) {
    event.preventDefault();

    if (this.sprintForm().invalid()) {
      showFormErrors(this.sprintForm);
      return;
    }
    if (this.mutation.isPending()) return;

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
        onSuccess: (sprint) => {
          this.popoverState.set('closed');
          this.reset();
          this.created.emit(sprint);
          if (!this.opensCreated()) return;

          void this.router.navigate([
            '/workspaces',
            sprint.workspaceId,
            'teams',
            sprint.teamId,
            'sprints',
            sprint.id,
          ]);
        },
        onError: (error) => toast.error(apiErrorMessage(error)),
      },
    );
  }
}
