import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { provideIcons } from '@ng-icons/core';
import { lucideX } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { HlmInputImports } from '@spartan-ng/helm/input';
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
import { whitespace } from '@_shared/validators';
import { ViewMutation } from '@core/mutations';
import { View, ViewType } from '@_shared/types';

@Component({
  selector: 'vel-rename-view-dialog',
  imports: [
    HlmButtonImports,
    HlmDialogImports,
    HlmIconImports,
    HlmInputImports,
    HlmFieldImports,
    FormField,
    FormRoot,
  ],
  templateUrl: './rename-view-dialog.html',
  styleUrl: './rename-view-dialog.css',
  providers: [provideIcons({ lucideX })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RenameViewDialog {
  private readonly viewMutationService = inject(ViewMutation);

  private readonly dialog = viewChild.required(HlmDialog);

  readonly view = input.required<View>();
  readonly viewType = input.required<ViewType>();
  // Explicit `null` = personal (team-less) view; omit to read the team from the
  // route (team-scoped pages).
  readonly teamId = input<string | null | undefined>(undefined);

  readonly viewModel = linkedSignal(() => ({ name: this.view().name }));

  private readonly routeParams = params<{
    workspaceId: string;
    teamId: string;
  }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly effectiveTeamId = computed(() => {
    const teamId = this.teamId();
    return teamId === undefined ? (this.routeParams().teamId ?? null) : teamId;
  });

  readonly mutation = injectMutation(() => ({
    ...this.viewMutationService.update(
      this.workspaceId() ?? '',
      this.effectiveTeamId(),
      this.viewType(),
      this.view().id,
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
    this.viewModel.set({ name: this.view().name });
    this.dialog().open();
  }

  close() {
    this.dialog().close(undefined, 0);
  }

  submit(event: SubmitEvent) {
    event.preventDefault();

    const name = this.viewModel().name;
    if (name === this.view().name) {
      this.close();
      return;
    }

    this.mutation.mutate(
      { name },
      {
        onSuccess: () => {
          this.close();
        },
      },
    );
  }
}
