import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { form, FormField, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogClose,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from '@angular/material/dialog';
import { MatFormField, MatHint, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { StatusQueries } from '@core/queries';
import { Status } from '@core/types';
import { injectMutation, QueryClient } from '@tanstack/angular-query-experimental';
import { generateLastOrder } from '@_shared/lexicographical-order-generator';
import { Mutations } from '../_data/mutations';

type StatusDialogData = {
  projectId: number;
  lastStatusOrder?: string | null;
  status?: Status;
};

@Component({
  selector: 'vel-status-dialog-form',
  imports: [
    MatDialogTitle,
    MatDialogContent,
    MatFormField,
    MatInput,
    MatLabel,
    MatDialogActions,
    MatDialogClose,
    MatButtonModule,
    FormField,
    MatHint,
  ],
  templateUrl: './status-dialog-form.html',
  styleUrl: './status-dialog-form.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusDialogForm {
  private readonly dialogRef = inject(MatDialogRef<StatusDialogForm>);
  private readonly queryClient = inject(QueryClient);
  private readonly mutations = inject(Mutations);
  private readonly data = inject<StatusDialogData>(MAT_DIALOG_DATA);
  private readonly statusQueries = inject(StatusQueries);

  private readonly isEditMode = computed(() => this.data.status !== undefined);
  readonly dialogTitle = computed(() => (this.isEditMode() ? 'Edit Status' : 'New Status'));

  private readonly model = signal({
    title: this.data.status?.title ?? '',
  });

  readonly statusForm = form(this.model, (schemaPath) => {
    required(schemaPath.title, { message: 'Title is required' });
  });

  readonly mutation = injectMutation(() => {
    const title = this.model().title.trim();

    if (this.isEditMode()) {
      const status = this.data.status!;

      return {
        ...this.mutations.updateStatusMutation(status.id, this.data.projectId, {
          title,
        }),
        onSuccess: (updatedStatus: Status) => {
          this.queryClient.setQueryData<Status[]>(
            this.statusQueries.keys.byProjectId(this.data.projectId),
            (current = []) =>
              current.map((item) => (item.id === updatedStatus.id ? updatedStatus : item)),
          );

          this.dialogRef.close();
        },
      };
    }

    return {
      ...this.mutations.createStatusMutation({
        projectId: this.data.projectId,
        title,
        order: generateLastOrder(this.data.lastStatusOrder ?? null),
      }),
      onSuccess: (newStatus: Status) => {
        this.queryClient.setQueryData<Status[]>(
          this.statusQueries.keys.byProjectId(this.data.projectId),
          (current = []) => [...current, newStatus],
        );

        this.dialogRef.close();
      },
    };
  });

  save(event: SubmitEvent) {
    event.preventDefault();

    if (this.statusForm().invalid()) {
      this.statusForm().markAsTouched();
      return;
    }

    this.mutation.mutate();
  }
}
