import {
  booleanAttribute,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronRight, lucidePlus } from '@ng-icons/lucide';
import { ButtonVariants, HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import {
  form,
  FormField,
  FormRoot,
  minLength,
  required,
} from '@angular/forms/signals';
import type { BrnDialogState } from '@spartan-ng/brain/dialog';
import type { BrnPopoverAlign } from '@spartan-ng/brain/popover';
import { injectMutation } from '@tanstack/angular-query';
import { params } from '@signality/core';
import { whitespace } from '@_shared/validators';
import { ProjectMutation } from '@core/mutations';
import { PriorityLevelSelection } from '@_shared/ui-widgets/priority-level-selection/priority-level-selection';
import { DateSelection } from '@_shared/ui-widgets/date-selection/date-selection';
import { TeamSelection } from '@_shared/ui-widgets/team-selection/team-selection';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { LoadError } from '@_shared/ui-widgets/load-error/load-error';
import { Project } from '@_shared/types';
import { showFormErrors } from '@_shared/utils/show-form-errors';
import { Router } from '@angular/router';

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
  selector: 'vel-new-project-popover',
  imports: [
    LoadError,
    HlmSkeletonImports,
    HlmButtonImports,
    HlmIconImports,
    HlmInputImports,
    HlmFieldImports,
    HlmPopoverImports,
    NgIcon,
    FormField,
    FormRoot,
    PriorityLevelSelection,
    DateSelection,
    TeamSelection,
  ],
  templateUrl: './new-project-popover.html',
  providers: [provideIcons({ lucidePlus, lucideChevronRight })],
})
export class NewProjectPopover {
  private readonly projectMutationService = inject(ProjectMutation);
  private readonly router = inject(Router);

  private readonly routeParams = params<{
    workspaceId: string;
    teamId: string;
  }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly teamId = computed(() => this.routeParams().teamId);

  readonly align = input<BrnPopoverAlign>('end');
  readonly size = input<'default' | 'sm'>('default');
  readonly variant = input<ButtonVariants['variant']>('default');
  readonly compact = input(false, { transform: booleanAttribute });
  // Off where something else opens the popover through `open`.
  readonly showTrigger = input(true, { transform: booleanAttribute });

  readonly popoverState = signal<BrnDialogState | null>(null);
  readonly anchor = signal<HTMLElement | null>(null);

  readonly projectModel = signal({
    ...EMPTY_PROJECT,
    teamId: this.teamId() ?? '',
  });

  readonly mutation = injectMutation(() => ({
    ...this.projectMutationService.create(this.workspaceId() ?? ''),
  }));

  readonly projectForm = form(this.projectModel, (schemaPath) => {
    required(schemaPath.name, { message: 'Name is required' });
    minLength(schemaPath.name, 3, {
      message: 'Name must be at least 3 characters',
    });
    whitespace(schemaPath.name, {
      message: 'Name cannot be an empty space',
    });

    required(schemaPath.teamId, { message: 'Team is required' });
  });

  open(anchor: HTMLElement) {
    this.anchor.set(anchor);
    this.popoverState.set('open');
  }

  onStateChange(state: BrnDialogState) {
    this.popoverState.set(state);
    if (state === 'closed') this.reset();
  }

  private openProject(project: Project) {
    const team =
      project.teamId === this.teamId() ? ['teams', project.teamId] : [];

    void this.router.navigate([
      '/workspaces',
      project.workspaceId,
      ...team,
      'projects',
      project.id,
    ]);
  }

  reset() {
    this.projectForm().reset({
      ...EMPTY_PROJECT,
      teamId: this.teamId() ?? '',
    });
  }

  submit(event: SubmitEvent) {
    event.preventDefault();
    if (this.projectForm().invalid()) {
      showFormErrors(this.projectForm);
      return;
    }
    if (this.mutation.isPending()) return;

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
        onSuccess: (project) => {
          this.popoverState.set('closed');
          this.reset();
          this.openProject(project);
        },
      },
    );
  }
}
