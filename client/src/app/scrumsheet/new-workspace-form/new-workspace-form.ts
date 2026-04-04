import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { injectMutation, injectQuery } from '@tanstack/angular-query-experimental';
import {
  MatAutocompleteModule,
  MatAutocompleteSelectedEvent,
} from '@angular/material/autocomplete';
import { MatChipsModule } from '@angular/material/chips';
import { form, FormField, required } from '@angular/forms/signals';
import { WorkspaceMutations } from '@core/mutations';
import { UserQueries } from '@core/queries';

@Component({
  selector: 'vel-new-workspace-form',
  imports: [
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    MatAutocompleteModule,
    MatChipsModule,
    FormField,
  ],
  templateUrl: './new-workspace-form.html',
  styleUrl: './new-workspace-form.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewWorkspaceForm {
  private readonly userQueries = inject(UserQueries);
  private readonly workspaceMutations = inject(WorkspaceMutations);
  private readonly dialogRef = inject(MatDialogRef<NewWorkspaceForm>);

  readonly workspaceModel = signal({
    name: '',
    description: '',
    members: [] as number[],
  });

  workspaceForm = form(this.workspaceModel, (schemaPath) => {
    required(schemaPath.name, { message: 'Workspace name is required' });
  });

  usersQuery = injectQuery(() => ({
    ...this.userQueries.all(),
  }));

  readonly selectedUsers = computed(() => {
    const users = this.usersQuery.data() ?? [];
    const selectedUserIds = this.workspaceModel().members;

    return users.filter((user) => selectedUserIds.includes(user.id));
  });

  readonly filteredOptions = computed(() => {
    const users = this.usersQuery.data() ?? [];
    const selectedUserIds = this.workspaceModel().members;

    return users.filter((user) => !selectedUserIds.includes(user.id));
  });

  mutation = injectMutation(() => ({
    ...this.workspaceMutations.create(),
    onSettled: () => this.dialogRef.close(),
  }));

  addUserToSelectedList(event: MatAutocompleteSelectedEvent) {
    this.workspaceModel.update((prev) => ({
      ...prev,
      members: [...prev.members, Number(event.option.value)],
    }));
  }

  removeUserFromSelectedList(userId: number) {
    this.workspaceModel.update((prev) => ({
      ...prev,
      members: prev.members.filter((m) => m != userId),
    }));
  }

  submit(event: SubmitEvent) {
    event.preventDefault();

    this.mutation.mutate({
      name: this.workspaceModel().name,
      description: this.workspaceModel().description,
      members: this.workspaceModel().members,
    });
  }
}
