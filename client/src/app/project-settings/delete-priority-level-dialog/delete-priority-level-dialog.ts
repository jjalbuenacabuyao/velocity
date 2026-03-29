import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatDialogContent, MatDialogActions, MatDialogRef, MAT_DIALOG_DATA, MatDialogTitle } from "@angular/material/dialog";
import { Mutations } from '../_data/mutations';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { MatButtonModule } from '@angular/material/button';
import { PriorityLevel } from '@core/types';

@Component({
  selector: 'vel-delete-priority-level-dialog',
  imports: [MatDialogContent, MatDialogActions, MatDialogTitle, MatButtonModule],
  templateUrl: './delete-priority-level-dialog.html',
  styleUrl: './delete-priority-level-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeletePriorityLevelDialog {
  private readonly dialogRef = inject(MatDialogRef<DeletePriorityLevelDialog>);
  private readonly data = inject<{ 
    plId: number;
    projectId: number;
  }>(MAT_DIALOG_DATA);
  private readonly mutations = inject(Mutations);

  readonly deleteMutation = injectMutation(() => ({
    ...this.mutations.deletePriorityLevelMutation(this.data.plId, this.data.projectId),
    onMutate: (_data, context) => {
      const plQueryKey = ['priority-levels', this.data.projectId];
      const previousPls = context.client.getQueryData<PriorityLevel[]>(plQueryKey);
      const updatedPl = previousPls?.filter(pl => pl.id !== this.data.plId);
  
      context.client.setQueryData(plQueryKey, updatedPl);
      this.dialogRef.close();
  
      return previousPls;
    },
  }));
}
