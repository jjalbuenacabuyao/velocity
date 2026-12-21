import {
  Component,
  computed,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { injectMutation } from '@tanstack/angular-query';
import {
  HlmAlertDialog,
  HlmAlertDialogImports,
} from '@spartan-ng/helm/alert-dialog';
import { params } from '@signality/core';
import { ViewMutation } from '@core/mutations';
import { View, ViewType } from '@_shared/types';

@Component({
  selector: 'vel-delete-view-alert-dialog',
  imports: [HlmAlertDialogImports],
  templateUrl: './delete-view-alert-dialog.html',
  styleUrl: './delete-view-alert-dialog.css',
})
export class DeleteViewAlertDialog {
  private readonly viewMutationService = inject(ViewMutation);

  private readonly dialog = viewChild.required(HlmAlertDialog);

  readonly view = input.required<View>();
  readonly viewType = input.required<ViewType>();
  /** Emits on confirm with the request, which rejects if the server refuses. */
  readonly deleting = output<Promise<unknown>>();
  readonly teamId = input<string | null | undefined>(undefined);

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
    ...this.viewMutationService.delete(
      this.workspaceId() ?? '',
      this.effectiveTeamId(),
      this.viewType(),
      this.view().id,
    ),
  }));

  open() {
    this.dialog().open();
  }

  confirm() {
    // The view leaves the list at once, taking this dialog with it, so the
    // parent is handed the outcome now.
    this.deleting.emit(this.mutation.mutateAsync());
  }
}
