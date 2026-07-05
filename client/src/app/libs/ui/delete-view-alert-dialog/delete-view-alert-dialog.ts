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
import { ViewMutation } from '../../mutations';
import { View, ViewType } from '../../types';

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

  private readonly routeParams = params<{
    workspaceId: string;
    teamId: string;
  }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly teamId = computed(() => this.routeParams().teamId);

  readonly mutation = injectMutation(() => ({
    ...this.viewMutationService.delete(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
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
