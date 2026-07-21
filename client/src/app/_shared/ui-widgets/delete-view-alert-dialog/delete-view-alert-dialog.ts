import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { HlmAlertDialog, HlmAlertDialogImports } from '@spartan-ng/helm/alert-dialog';
import { params } from '@signality/core';
import { ViewMutation } from '@core/mutations';
import { View, ViewType } from '@_shared/types';

@Component({
  selector: 'vel-delete-view-alert-dialog',
  imports: [HlmAlertDialogImports],
  templateUrl: './delete-view-alert-dialog.html',
  styleUrl: './delete-view-alert-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeleteViewAlertDialog {
  private readonly viewMutationService = inject(ViewMutation);

  private readonly dialog = viewChild.required(HlmAlertDialog);

  readonly view = input.required<View>();
  readonly viewType = input.required<ViewType>();
  readonly deleted = output<void>();
  // Explicit `null` = personal (team-less) view; omit to read the team from the
  // route (team-scoped pages).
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
    this.mutation.mutate();
    this.deleted.emit();
  }
}
