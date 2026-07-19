import {
  Component,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { Editor } from '../../libs/ui/editor/editor';
import { CreateTeamRequest } from '../../libs/types';
import {
  form,
  maxLength,
  minLength,
  required,
  FormField,
  FormRoot,
  disabled,
} from '@angular/forms/signals';
import { whitespace } from '../../libs/validators';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { TeamMutation } from '../../libs/mutations';
import { params } from '@signality/core';

@Component({
  selector: 'vel-new-team-dialog',
  imports: [
    HlmDialogImports,
    HlmButtonImports,
    HlmFieldImports,
    HlmInputImports,
    Editor,
    FormField,
    FormRoot,
  ],
  templateUrl: './new-team-dialog.html',
  styleUrl: './new-team-dialog.css',
})
export class NewTeamDialog {
  private teamMutation = inject(TeamMutation);

  private readonly dialog = viewChild.required(HlmDialog);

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

      required(schema.description, {
        message: 'Description is required',
      });
      whitespace(schema.description, {
        message: 'Description must no be a whitespace',
      });
      disabled(schema.description, {
        when: () => this.mutation.isPending(),
      });
    },
    {
      submission: {
        action: async () => this.submit(),
      },
    },
  );

  readonly mutation = injectMutation(() => ({
    ...this.teamMutation.create(this.workspaceId() ?? ''),
  }));

  private setCodeBasedOnName = effect(() => {
    // const { name, teamCode } = this.model();
    const name = this.form.name().value();
    const code = this.form.teamCode().value();
    const nextTeamCode = name.toUpperCase().slice(0, this.MIN_CODE_LENGTH);

    if (code === nextTeamCode) return;

    this.form.teamCode().value.set(nextTeamCode);
  });

  open() {
    this.dialog().open();
  }

  private submit() {
    if (
      !this.workspaceId() ||
      this.form().invalid() ||
      this.mutation.isPending()
    )
      return;

    this.mutation.mutate(this.form().value(), {
      onSuccess: () => {
        this.form().reset({ ...this.INITIAL_MODEL });
        this.dialog().close(undefined, 0);
      },
    });
  }
}
