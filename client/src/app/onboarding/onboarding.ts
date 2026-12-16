import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import {
  disabled,
  form,
  FormField,
  FormRoot,
  maxLength,
  minLength,
  required,
} from '@angular/forms/signals';
import { Router } from '@angular/router';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { Editor } from '@_shared/ui-widgets/editor/editor';
import { TeamMutation, WorkspaceMutation } from '@core/mutations';
import { CreateTeamRequest, Workspace } from '@_shared/types';
import { whitespace } from '@_shared/validators';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideMoveRight } from '@ng-icons/lucide';

@Component({
  selector: 'vel-onboarding',
  imports: [
    HlmCardImports,
    HlmFieldImports,
    HlmInputImports,
    HlmButtonImports,
    Editor,
    FormField,
    FormRoot,
    NgIcon,
  ],
  templateUrl: './onboarding.html',
  styleUrl: './onboarding.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  viewProviders: [provideIcons({ lucideMoveRight })],
})
export class Onboarding {
  private readonly router = inject(Router);
  private readonly workspaceMutation = inject(WorkspaceMutation);
  private readonly teamMutation = inject(TeamMutation);

  private readonly MIN_CODE_LENGTH = 3;
  private readonly MAX_CODE_LENGTH = 6;

  // Teams aren't on the new server yet, so setup ends at the workspace. Set
  // this once they are.
  protected readonly teamsPorted: boolean = false;

  readonly step = signal<'workspace' | 'team'>('workspace');
  readonly createdWorkspace = signal<Workspace | null>(null);

  readonly workspaceModel = signal({ workspaceName: '', description: '' });

  readonly workspaceMutationRef = injectMutation(() => ({
    ...this.workspaceMutation.create(),
  }));

  readonly workspaceForm = form(this.workspaceModel, (schema) => {
    required(schema.workspaceName, {
      message: 'Workspace name is required',
    });
    minLength(schema.workspaceName, 3, {
      message: 'Workspace name must be at least 3 characters',
    });
    whitespace(schema.workspaceName, {
      message: 'Workspace name cannot be an empty space',
    });
    disabled(schema.workspaceName, {
      when: () => this.workspaceMutationRef.isPending(),
    });

    required(schema.description, {
      message: 'Description is required',
    });
    minLength(schema.description, 3, {
      message: 'Description must be at least 3 characters',
    });
    whitespace(schema.description, {
      message: 'Description cannot be an empty space',
    });
    disabled(schema.description, {
      when: () => this.workspaceMutationRef.isPending(),
    });
  });

  private readonly INITIAL_TEAM: CreateTeamRequest = {
    name: '',
    description: '',
    teamCode: '',
  };
  readonly teamModel = signal<CreateTeamRequest>({ ...this.INITIAL_TEAM });

  private readonly workspaceId = computed(
    () => this.createdWorkspace()?.id ?? '',
  );

  readonly teamMutationRef = injectMutation(() => ({
    ...this.teamMutation.create(this.workspaceId()),
  }));

  readonly teamForm = form(this.teamModel, (schema) => {
    required(schema.name, {
      message: 'Name is required',
    });
    whitespace(schema.name, {
      message: 'Name must not be a whitespace',
    });
    disabled(schema.name, {
      when: () => this.teamMutationRef.isPending(),
    });

    required(schema.teamCode, {
      message: 'Code is required',
    });
    whitespace(schema.teamCode, {
      message: 'Code must not be a whitespace',
    });
    minLength(schema.teamCode, this.MIN_CODE_LENGTH, {
      message: `Code must be at least ${this.MIN_CODE_LENGTH} characters`,
    });
    maxLength(schema.teamCode, this.MAX_CODE_LENGTH, {
      message: `Code must not exceed ${this.MAX_CODE_LENGTH} characters`,
    });
    disabled(schema.teamCode, {
      when: () => this.teamMutationRef.isPending(),
    });

    required(schema.description, {
      message: 'Description is required',
    });
    whitespace(schema.description, {
      message: 'Description must not be a whitespace',
    });
    disabled(schema.description, {
      when: () => this.teamMutationRef.isPending(),
    });
  });

  private setCodeBasedOnName = effect(() => {
    const name = this.teamForm.name().value();
    const code = this.teamForm.teamCode().value();
    const nextTeamCode = name.toUpperCase().slice(0, this.MIN_CODE_LENGTH);

    if (code === nextTeamCode) return;

    this.teamForm.teamCode().value.set(nextTeamCode);
  });

  submitWorkspace(event: SubmitEvent) {
    event.preventDefault();

    if (
      this.workspaceForm().invalid() ||
      this.workspaceMutationRef.isPending()
    ) {
      return;
    }

    this.workspaceMutationRef.mutate(
      {
        name: this.workspaceModel().workspaceName,
        description: this.workspaceModel().description,
      },
      {
        onSuccess: (workspace) => {
          if (!this.teamsPorted) {
            this.router.navigate(['/workspaces', workspace.id]);
            return;
          }

          this.createdWorkspace.set(workspace);
          this.step.set('team');
        },
      },
    );
  }

  submitTeam(event: SubmitEvent) {
    event.preventDefault();

    const workspace = this.createdWorkspace();

    if (
      !workspace ||
      this.teamForm().invalid() ||
      this.teamMutationRef.isPending()
    ) {
      return;
    }

    this.teamMutationRef.mutate(this.teamForm().value(), {
      onSuccess: (team) => {
        this.router.navigate([
          '/workspaces',
          workspace.id,
          'teams',
          team.id,
          'issues',
        ]);
      },
    });
  }
}
