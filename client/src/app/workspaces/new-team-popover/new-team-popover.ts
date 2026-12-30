import {
  booleanAttribute,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus } from '@ng-icons/lucide';
import type { BrnDialogState } from '@spartan-ng/brain/dialog';
import type { BrnPopoverAlign } from '@spartan-ng/brain/popover';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { Editor } from '@_shared/ui-widgets/editor/editor';
import { CreateTeamRequest } from '@_shared/types';
import {
  form,
  maxLength,
  minLength,
  required,
  FormField,
  FormRoot,
  disabled,
} from '@angular/forms/signals';
import { whitespace } from '@_shared/validators';
import { injectMutation } from '@tanstack/angular-query';
import { TeamMutation } from '@core/mutations';
import { params } from '@signality/core';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { LoadError } from '@_shared/ui-widgets/load-error/load-error';
import { showFormErrors } from '@_shared/utils/show-form-errors';
import { Router } from '@angular/router';

@Component({
  selector: 'vel-new-team-popover',
  imports: [
    LoadError,
    HlmSkeletonImports,
    HlmButtonImports,
    HlmIconImports,
    HlmPopoverImports,
    NgIcon,
    HlmFieldImports,
    HlmInputImports,
    Editor,
    FormField,
    FormRoot,
  ],
  templateUrl: './new-team-popover.html',
  providers: [provideIcons({ lucidePlus })],
})
export class NewTeamPopover {
  private teamMutation = inject(TeamMutation);
  private readonly router = inject(Router);

  readonly align = input<BrnPopoverAlign>('end');
  // Off where something else opens the popover through `open`.
  readonly showTrigger = input(true, { transform: booleanAttribute });

  readonly popoverState = signal<BrnDialogState | null>(null);
  readonly anchor = signal<HTMLElement | null>(null);

  private readonly INITIAL_MODEL: CreateTeamRequest = {
    name: '',
    description: '',
    teamCode: '',
  };
  readonly model = signal<CreateTeamRequest>({ ...this.INITIAL_MODEL });

  private routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly MAX_CODE_LENGTH = 6;
  private readonly MIN_CODE_LENGTH = 3;
  readonly form = form(
    this.model,
    (schema) => {
      required(schema.name, {
        message: 'Name is required',
      });
      whitespace(schema.name, {
        message: 'Name must no be a whitespace',
      });
      disabled(schema.name, {
        when: () => this.mutation.isPending(),
      });

      required(schema.teamCode, {
        message: 'Code is required',
      });
      whitespace(schema.teamCode, {
        message: 'Code must no be a whitespace',
      });
      minLength(schema.teamCode, this.MIN_CODE_LENGTH, {
        message: `Code must me at least ${this.MIN_CODE_LENGTH} characters`,
      });
      maxLength(schema.teamCode, this.MAX_CODE_LENGTH, {
        message: 'Code must not be greater than 3 characters',
      });
      disabled(schema.teamCode, {
        when: () => this.mutation.isPending(),
      });

      disabled(schema.description, {
        when: () => this.mutation.isPending(),
      });
    },
    {
      submission: {
        action: async () => this.submit(),
        onInvalid: (form) => showFormErrors(form),
      },
    },
  );

  readonly mutation = injectMutation(() => ({
    ...this.teamMutation.create(this.workspaceId() ?? ''),
  }));

  private setCodeBasedOnName = effect(() => {
    const name = this.form.name().value();
    const code = this.form.teamCode().value();
    const nextTeamCode = name.toUpperCase().slice(0, this.MIN_CODE_LENGTH);

    if (code === nextTeamCode) return;

    this.form.teamCode().value.set(nextTeamCode);
  });

  open(anchor: HTMLElement) {
    this.anchor.set(anchor);
    this.popoverState.set('open');
  }

  onStateChange(state: BrnDialogState) {
    this.popoverState.set(state);
    if (state === 'closed') this.form().reset({ ...this.INITIAL_MODEL });
  }

  private submit() {
    if (
      !this.workspaceId() ||
      this.form().invalid() ||
      this.mutation.isPending()
    )
      return;

    this.mutation.mutate(this.form().value(), {
      onSuccess: (team) => {
        this.popoverState.set('closed');
        this.form().reset({ ...this.INITIAL_MODEL });
        void this.router.navigate([
          '/workspaces',
          team.workspaceId,
          'teams',
          team.id,
        ]);
      },
    });
  }
}
