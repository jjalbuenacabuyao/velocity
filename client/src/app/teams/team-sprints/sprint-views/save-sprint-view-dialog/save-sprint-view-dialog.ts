import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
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
import { injectMutation } from '@tanstack/angular-query-experimental';
import { params } from '@signality/core';
import { whitespace } from '../../../../libs/validators';
import { ViewMutation } from '../../../../libs/mutations';
import { IssueFilter, View } from '../../../../libs/types';
import { SprintViewSettings } from '../../team-sprints-view-settings/sprint-view-settings';
import { serializeSprintViewPayload } from '../sprint-view-payload';

const EMPTY_VIEW: { name: string; isPrivate: boolean } = {
  name: '',
  isPrivate: false,
};

@Component({
  selector: 'vel-save-sprint-view-dialog',
  imports: [
    HlmButtonImports,
    HlmDialogImports,
    HlmIconImports,
    HlmInputImports,
    HlmLabelImports,
    HlmFieldImports,
    FormField,
    FormRoot,
  ],
  templateUrl: './save-sprint-view-dialog.html',
  styleUrl: './save-sprint-view-dialog.css',
  providers: [provideIcons({ lucideX })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SaveSprintViewDialog {
  private readonly viewMutationService = inject(ViewMutation);

  private readonly dialog = viewChild.required(HlmDialog);

  readonly settings = input.required<SprintViewSettings>();
  readonly filters = input.required<IssueFilter[]>();
  readonly created = output<View>();

  readonly viewModel = signal({ ...EMPTY_VIEW });

  private readonly routeParams = params<{
    workspaceId: string;
    teamId: string;
  }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly teamId = computed(() => this.routeParams().teamId);

  readonly mutation = injectMutation(() => ({
    ...this.viewMutationService.create(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
      'sprints',
    ),
  }));

  readonly viewForm = form(this.viewModel, (schemaPath) => {
    required(schemaPath.name, {
      message: 'Name is required',
    });
    minLength(schemaPath.name, 3, {
      message: 'Name must be at least 3 characters',
    });
    whitespace(schemaPath.name, {
      message: 'Name cannot be an empty space',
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
        name: this.viewModel().name,
        type: 'sprints',
        isPrivate: this.viewModel().isPrivate,
        payload: serializeSprintViewPayload(this.settings(), this.filters()),
      },
      {
        onSuccess: (view) => {
          this.close();
          this.viewForm().reset({ ...EMPTY_VIEW });
          this.created.emit(view);
        },
      },
    );
  }
}
