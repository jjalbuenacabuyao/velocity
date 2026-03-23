import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { form, FormField, required, validate } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Editor } from '@_shared/editor/editor';
import { SprintRepo } from '@core/services';
import { CreateSprintRequest, Sprint } from '@core/types';
import { injectMutation, QueryClient } from '@tanstack/angular-query-experimental';

type NewSprintDialogData = {
  workspaceId: number;
};

@Component({
  selector: 'vel-new-sprint-dialog',
  imports: [
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatDatepickerModule,
    FormField,
    Editor,
  ],
  templateUrl: './new-sprint-dialog.html',
  styleUrl: './new-sprint-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [provideNativeDateAdapter()],
})
export class NewSprintDialog {
  private readonly sprintRepo = inject(SprintRepo);
  private readonly queryClient = inject(QueryClient);
  private readonly dialogRef = inject(MatDialogRef<NewSprintDialog>);
  private readonly data = inject<NewSprintDialogData>(MAT_DIALOG_DATA);

  protected readonly sprintModel = signal({
    title: '',
    description: '',
    startDate: null as Date | null,
    endDate: null as Date | null,
  });
  protected readonly sprintForm = form(this.sprintModel, (schemaPath) => {
    required(schemaPath.title, { message: 'Title is required' });
    required(schemaPath.startDate, { message: 'Start date is required' });
    required(schemaPath.endDate, { message: 'End date is required' });
    validate(schemaPath.endDate, ({ value, valueOf }) => {
      const startDate = valueOf(schemaPath.startDate);
      const endDate = value();

      if (startDate && endDate && endDate.getTime() < startDate.getTime()) {
        return {
          kind: 'endBeforeStart',
          message: 'End date must be on or after the start date.',
        };
      }

      return null;
    });
  });
  protected readonly createSprintMutation = injectMutation(() => ({
    mutationFn: (request: CreateSprintRequest) => this.sprintRepo.createSprint(request),
    onSuccess: (sprint: Sprint) => {
      this.queryClient.setQueryData<Sprint[]>(['sprints', sprint.workspaceId], (current = []) =>
        [...current, sprint].sort(
          (left, right) => new Date(left.startDate).getTime() - new Date(right.startDate).getTime(),
        ),
      );

      this.dialogRef.close(sprint);
    },
  }));
  protected readonly submitError = computed(() => {
    const error = this.createSprintMutation.error();
    if (!error) return null;

    return error instanceof Error ? error.message : 'Unable to create sprint.';
  });
  protected readonly sprintRangeHint = computed(() => {
    const { startDate, endDate } = this.sprintModel();
    if (!startDate || !endDate) return null;

    const millisecondsPerDay = 24 * 60 * 60 * 1000;
    const diffInDays =
      Math.floor((endDate.getTime() - startDate.getTime()) / millisecondsPerDay) + 1;
    const totalDays = Math.max(diffInDays, 1);

    return `${totalDays} ${totalDays === 1 ? 'day' : 'days'}`;
  });

  protected save(event: SubmitEvent) {
    event.preventDefault();

    if (this.sprintForm().invalid()) {
      this.sprintForm().markAsTouched();
      return;
    }

    const model = this.sprintModel();
    if (!model.startDate || !model.endDate) {
      this.sprintForm().markAsTouched();
      return;
    }

    this.createSprintMutation.mutate({
      workspaceId: this.data.workspaceId,
      title: model.title.trim(),
      description: model.description,
      startDate: model.startDate.toISOString(),
      endDate: model.endDate.toISOString(),
      status: 'Upcoming',
    });
  }

  protected updateDescription(description: string) {
    this.sprintModel.update((previous) => ({
      ...previous,
      description,
    }));
  }
}
