import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { form, FormField, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TeamMutations } from '@core/mutations';
import { injectMutation } from '@tanstack/angular-query-experimental';

@Component({
  selector: 'vel-new-team-dialog',
  imports: [MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, FormField],
  templateUrl: './new-team-dialog.html',
  styleUrl: './new-team-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewTeamDialog {
  private readonly teamMutations = inject(TeamMutations);
  private readonly dialogRef = inject(MatDialogRef<NewTeamDialog>);
  private readonly data = inject<{ workspaceId: number }>(MAT_DIALOG_DATA);

  private readonly teamModel = signal({
    name: '',
    teamCode: '',
  });

  protected newTeamForm = form(this.teamModel, (schemaPath) => {
    required(schemaPath.name);
    required(schemaPath.teamCode);
  });

  readonly mutation = injectMutation(() => ({
    ...this.teamMutations.create(this.data.workspaceId),
    onSettled: () => this.dialogRef.close(),
  }));

  save(event: SubmitEvent) {
    event.preventDefault();

    const model = this.teamModel();
    this.mutation.mutate({
      name: model.name,
      teamCode: model.teamCode,
      workspaceId: this.data.workspaceId,
    });
  }
}
