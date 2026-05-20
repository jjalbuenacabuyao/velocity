import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { form, FormField, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ProjectMutations } from '@core/mutations';
import { injectMutation } from '@tanstack/angular-query-experimental';

@Component({
  selector: 'vel-new-project-dialog',
  imports: [MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, FormField],
  templateUrl: './new-project-dialog.html',
  styleUrl: './new-project-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewProjectDialog {
  private readonly projectMutations = inject(ProjectMutations);
  private readonly dialogRef = inject(MatDialogRef<NewProjectDialog>);
  private readonly data = inject<{ workspaceId: number }>(MAT_DIALOG_DATA);

  private readonly projectModel = signal({
    name: '',
    description: '',
  });

  protected newProjectForm = form(this.projectModel, (schemaPath) => {
    required(schemaPath.name);
  });

  readonly mutation = injectMutation(() => ({
    ...this.projectMutations.create(this.data.workspaceId),
    onSettled: () => this.dialogRef.close(),
  }));

  save(event: SubmitEvent) {
    event.preventDefault();

    const model = this.projectModel();
    this.mutation.mutate({
      name: model.name,
      description: model.description,
      isPublic: true,
      workspaceId: this.data.workspaceId,
    });
  }
}
