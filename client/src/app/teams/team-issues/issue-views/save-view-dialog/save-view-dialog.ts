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
import { IssueViewSettings } from '../../team-issues-view-settings/issue-view-settings';
import { serializeIssueViewPayload } from '../issue-view-payload';

const EMPTY_VIEW: { name: string; isPrivate: boolean } = {
  name: '',
  isPrivate: false,
};

@Component({
  selector: 'vel-save-view-dialog',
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
  templateUrl: './save-view-dialog.html',
  styleUrl: './save-view-dialog.css',
  providers: [provideIcons({ lucideX })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SaveViewDialog {
  private readonly viewMutationService = inject(ViewMutation);

  private readonly dialog = viewChild.required(HlmDialog);

  readonly settings = input.required<IssueViewSettings>();
  readonly filters = input.required<IssueFilter[]>();
  readonly created = output<View>();
  // Explicit `null` = personal (team-less) view; omit to read the team from the
  // route (team-scoped pages).
  readonly teamId = input<string | null | undefined>(undefined);

  readonly viewModel = signal({ ...EMPTY_VIEW });

  private readonly routeParams = params<{
    workspaceId: string;
    teamId: string;
  }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly effectiveTeamId = computed(() => {
    const teamId = this.teamId();
    return teamId === undefined ? (this.routeParams().teamId ?? null) : teamId;
  });
  // Personal (team-less) views are always private, so the visibility toggle is
  // hidden for them.
  readonly isPersonal = computed(() => this.effectiveTeamId() === null);

  readonly mutation = injectMutation(() => ({
    ...this.viewMutationService.create(
      this.workspaceId() ?? '',
      this.effectiveTeamId(),
      'issues',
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
        type: 'issues',
        isPrivate: this.isPersonal() ? true : this.viewModel().isPrivate,
        payload: serializeIssueViewPayload(this.settings(), this.filters()),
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
