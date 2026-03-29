import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  MatDialogRef,
  MatDialogTitle,
  MatDialogContent,
  MatDialogActions,
  MatDialogClose,
  MAT_DIALOG_DATA,
} from '@angular/material/dialog';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatAnchor } from '@angular/material/button';
import { form, required, FormField } from '@angular/forms/signals';
import { Mutations } from '../_data/mutations';
import { injectMutation, QueryClient } from '@tanstack/angular-query-experimental';
import { generateLastOrder } from '@_shared/lexicographical-order-generator';
import { PriorityLevel } from '@core/types';
import { QueryKeys } from '../_store/query-keys';

@Component({
  selector: 'vel-new-priority-level-dialog',
  imports: [
    MatDialogTitle,
    MatDialogContent,
    MatFormField,
    MatInput,
    MatLabel,
    MatDialogActions,
    MatAnchor,
    MatDialogClose,
    FormField,
  ],
  templateUrl: './new-priority-level-dialog.html',
  styleUrl: './new-priority-level-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewPriorityLevelDialog {
  private readonly dialogRef = inject(MatDialogRef<NewPriorityLevelDialog>);
  private readonly mutations = inject(Mutations);
  private readonly data = inject<{
    projectId: number;
    lastPlOrder: string | null;
  }>(MAT_DIALOG_DATA);
  private readonly queryKeys = inject(QueryKeys);
  private readonly queryClient = inject(QueryClient);

  private readonly newPlModel = signal({
    title: '',
  });

  readonly newPlForm = form(this.newPlModel, (schemaPath) => {
    required(schemaPath.title, { message: 'Title is required' });
  });

  readonly mutation = injectMutation(() => ({
    ...this.mutations.createPriorityLevelMutation({
      projectId: this.data.projectId,
      title: this.newPlModel().title,
      order: generateLastOrder(this.data.lastPlOrder),
    }),
    onSuccess: (newPl) => {
      this.queryClient.setQueryData(
        this.queryKeys.plQueryKey(), 
        (current: PriorityLevel[]) => [...current, newPl]
      );
      this.dialogRef.close();
    },
  }));

  createNewPriorityLevel(event: SubmitEvent) {
    event.preventDefault();

    this.mutation.mutate();
  }
}
