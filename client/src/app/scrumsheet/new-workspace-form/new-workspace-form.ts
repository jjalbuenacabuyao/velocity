import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { MatAutocompleteModule, MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { MatChipsModule } from '@angular/material/chips';
import { form, FormField, required } from '@angular/forms/signals';
import { WorkspaceRepo } from '@core/services';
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
  private readonly queryClient = inject(QueryClient);
  private readonly userQueries = inject(UserQueries);
  private readonly workspaceRepo = inject(WorkspaceRepo);
  private readonly dialogRef = inject(MatDialogRef<NewWorkspaceForm>)

  readonly workspaceModel = signal({
    name: '',
    description: '',
    members: [] as number[],
  });

  workspaceForm = form(this.workspaceModel, (schemaPath) => {
    required(schemaPath.name, { message: 'Workspace name is required' });
  });

  usersQuery = injectQuery(() => ({
    ...this.userQueries.all()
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
    mutationFn: () =>
      this.workspaceRepo.createWorkspace(
        this.workspaceModel().name,
        this.workspaceModel().description,
        this.workspaceModel().members,
      ),
    onSuccess: (data, _variables, _onMutateResult, context) => {
      const prevWorkspaces = this.queryClient.getQueryData(['my-workspaces']);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      context.client.setQueryData(['my-workspaces'], (old: any) => [...old, data]);
      return { prevWorkspaces };
    },
    onSettled: () => this.dialogRef.close()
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

    this.mutation.mutate();
  }
}
