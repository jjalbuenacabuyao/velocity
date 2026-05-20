import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogClose,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { PriorityLevelQueries, StatusQueries } from '@core/queries';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { WorkspaceStore } from '@core/store';
import { PriorityLevel, Status } from '@core/types';
import { Mutations } from '../_data/mutations';
import { MatIcon } from '@angular/material/icon';

type DeleteConfirmationDialogData = {
  kind: 'status' | 'priority-level';
  itemId: number;
  workspaceId: number;
};

@Component({
  selector: 'vel-delete-confirmation-dialog',
  imports: [
    MatDialogContent,
    MatDialogActions,
    MatDialogTitle,
    MatButtonModule,
    MatDialogClose,
    MatIcon,
  ],
  templateUrl: './delete-confirmation-dialog.html',
  styleUrl: './delete-confirmation-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeleteConfirmationDialog {
  private readonly dialogRef = inject(MatDialogRef<DeleteConfirmationDialog>);
  private readonly data = inject<DeleteConfirmationDialogData>(MAT_DIALOG_DATA);
  private readonly mutations = inject(Mutations);
  private readonly priorityLevelQueries = inject(PriorityLevelQueries);
  private readonly statusQueries = inject(StatusQueries);
  private readonly workspaceStore = inject(WorkspaceStore);

  readonly dialogTitle = computed(() =>
    this.data.kind === 'status' ? 'Delete Status' : 'Delete Priority Level',
  );
  readonly dialogDescription = computed(() =>
    this.data.kind === 'status' ? 'status' : 'priority level',
  );

  readonly deleteMutation = injectMutation(() => ({
    ...(this.data.kind === 'status'
      ? this.mutations.deleteStatusMutation(this.data.itemId, this.data.workspaceId)
      : this.mutations.deletePriorityLevelMutation(this.data.itemId, this.data.workspaceId)),
    onMutate: (_data, context) => {
      const workspace = this.workspaceStore.workspace();

      if (this.data.kind === 'status') {
        const statusQueryKey = this.statusQueries.keys.byWorkspaceId(this.data.workspaceId);
        const previousStatuses = context.client.getQueryData<Status[]>(statusQueryKey);
        const updatedStatuses = previousStatuses?.filter(
          (status) => status.id !== this.data.itemId,
        );

        if (workspace?.defaultStatusId === this.data.itemId) {
          this.workspaceStore.updateWorkspaceDefaults({
            ...workspace,
            defaultStatusId: null,
          });
        }

        context.client.setQueryData(statusQueryKey, updatedStatuses);
        this.dialogRef.close();

        return previousStatuses;
      }

      const priorityLevelQueryKey = this.priorityLevelQueries.keys.byWorkspaceId(
        this.data.workspaceId,
      );
      const previousPriorityLevels =
        context.client.getQueryData<PriorityLevel[]>(priorityLevelQueryKey);
      const updatedPriorityLevels = previousPriorityLevels?.filter(
        (priorityLevel) => priorityLevel.id !== this.data.itemId,
      );

      if (workspace?.defaultPriorityLevelId === this.data.itemId) {
        this.workspaceStore.updateWorkspaceDefaults({
          ...workspace,
          defaultPriorityLevelId: null,
        });
      }

      context.client.setQueryData(priorityLevelQueryKey, updatedPriorityLevels);
      this.dialogRef.close();

      return previousPriorityLevels;
    },
  }));
}
