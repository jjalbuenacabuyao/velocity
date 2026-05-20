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
import { MatFormField, MatLabel, MatHint } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { PriorityLevelQueries } from '@core/queries';
import { PriorityLevel } from '@core/types';
import { injectMutation, QueryClient } from '@tanstack/angular-query-experimental';
import { generateLastOrder } from '@_shared/lexicographical-order-generator';
import { Mutations } from '../_data/mutations';

type PriorityLevelDialogData = {
  workspaceId: number;
  lastPlOrder?: string | null;
  priorityLevel?: PriorityLevel;
};

@Component({
  selector: 'vel-priority-level-dialog-form',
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
  templateUrl: './priority-level-dialog-form.html',
  styleUrl: './priority-level-dialog-form.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PriorityLevelDialogForm {
  private readonly dialogRef = inject(MatDialogRef<PriorityLevelDialogForm>);
  private readonly queryClient = inject(QueryClient);
  private readonly priorityLevelQueries = inject(PriorityLevelQueries);
  private readonly mutations = inject(Mutations);
  private readonly data = inject<PriorityLevelDialogData>(MAT_DIALOG_DATA);
  private readonly isEditMode = computed(() => this.data.priorityLevel !== undefined);
  readonly dialogTitle = computed(() =>
    this.isEditMode() ? 'Edit Priority Level' : 'New Priority Level',
  );

  private readonly model = signal({
    title: this.data.priorityLevel?.title ?? '',
    icon: this.data.priorityLevel?.icon ?? 'remove',
  });

  readonly priorityLevelForm = form(this.model, (schemaPath) => {
    required(schemaPath.title, { message: 'Title is required' });
    required(schemaPath.icon, { message: 'Icon is required' });
  });

  readonly mutation = injectMutation(() => {
    const title = this.model().title.trim();
    const icon = this.model().icon.trim();

    if (this.isEditMode()) {
      const priorityLevel = this.data.priorityLevel!;

      return {
        ...this.mutations.updatePriorityLevelMutation(priorityLevel.id, this.data.workspaceId, {
          title,
          icon,
        }),
        onSuccess: (updatedPriorityLevel: PriorityLevel) => {
          this.queryClient.setQueryData<PriorityLevel[]>(
            this.priorityLevelQueries.keys.byWorkspaceId(this.data.workspaceId),
            (current = []) =>
              current.map((item) =>
                item.id === updatedPriorityLevel.id ? updatedPriorityLevel : item,
              ),
          );

          this.dialogRef.close();
        },
      };
    }

    return {
      ...this.mutations.createPriorityLevelMutation({
        workspaceId: this.data.workspaceId,
        title,
        order: generateLastOrder(this.data.lastPlOrder ?? null),
        icon,
      }),
      onSuccess: (newPriorityLevel: PriorityLevel) => {
        this.queryClient.setQueryData<PriorityLevel[]>(
          this.priorityLevelQueries.keys.byWorkspaceId(this.data.workspaceId),
          (current = []) => [...current, newPriorityLevel],
        );

        this.dialogRef.close();
      },
    };
  });

  save(event: SubmitEvent) {
    event.preventDefault();

    if (this.priorityLevelForm().invalid()) {
      this.priorityLevelForm().markAsTouched();
      return;
    }

    this.mutation.mutate();
  }
}
