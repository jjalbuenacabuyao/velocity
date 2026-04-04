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
  projectId: number;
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
      ? this.mutations.deleteStatusMutation(this.data.itemId, this.data.projectId)
      : this.mutations.deletePriorityLevelMutation(this.data.itemId, this.data.projectId)),
    onMutate: (_data, context) => {
      const project = this.workspaceStore.getWorkspaceProjectById(this.data.projectId);

      if (this.data.kind === 'status') {
        const statusQueryKey = this.statusQueries.keys.byProjectId(this.data.projectId);
        const previousStatuses = context.client.getQueryData<Status[]>(statusQueryKey);
        const updatedStatuses = previousStatuses?.filter(
          (status) => status.id !== this.data.itemId,
        );

        if (project?.defaultStatusId === this.data.itemId) {
          this.workspaceStore.updateWorkspaceProject({
            ...project,
            defaultStatusId: null,
          });
        }

        context.client.setQueryData(statusQueryKey, updatedStatuses);
        this.dialogRef.close();

        return previousStatuses;
      }

      const priorityLevelQueryKey = this.priorityLevelQueries.keys.byProjectId(this.data.projectId);
      const previousPriorityLevels =
        context.client.getQueryData<PriorityLevel[]>(priorityLevelQueryKey);
      const updatedPriorityLevels = previousPriorityLevels?.filter(
        (priorityLevel) => priorityLevel.id !== this.data.itemId,
      );

      if (project?.defaultPriorityLevelId === this.data.itemId) {
        this.workspaceStore.updateWorkspaceProject({
          ...project,
          defaultPriorityLevelId: null,
        });
      }

      context.client.setQueryData(priorityLevelQueryKey, updatedPriorityLevels);
      this.dialogRef.close();

      return previousPriorityLevels;
    },
  }));
}
