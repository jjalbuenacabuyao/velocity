import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { form, required } from '@angular/forms/signals';
import { MatAutocompleteModule, MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { UserRepo, WorkspaceRepo } from '@core/services';
import { User } from '@core/types';
import { injectMutation, injectQuery } from '@tanstack/angular-query-experimental';

@Component({
  selector: 'vel-add-member-dialog',
  imports: [
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    MatAutocompleteModule,
  ],
  templateUrl: './add-member-dialog.html',
  styleUrl: './add-member-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddMemberDialog {
  private readonly data = inject<{ workspaceId: number; workspaceMembers: User[] }>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<AddMemberDialog, User>);
  private readonly userRepo = inject(UserRepo);
  private readonly workspaceRepo = inject(WorkspaceRepo);

  protected readonly memberModel = signal({
    memberId: null as number | null,
  });
  protected readonly searchTerm = signal('');

  protected readonly memberForm = form(this.memberModel, (schemaPath) => {
    required(schemaPath.memberId, { message: 'Select a member to add' });
  });

  private readonly usersQuery = injectQuery(() => ({
    queryKey: ['all-users'],
    queryFn: () => this.userRepo.getAllUsers(),
  }));

  protected readonly availableUsers = computed(() => {
    const users = this.usersQuery.data() ?? [];
    const memberIds = new Set(this.data.workspaceMembers.map((member) => member.id));

    return users.filter((user) => !memberIds.has(user.id));
  });

  protected readonly selectedMember = computed(
    () => this.availableUsers().find((user) => user.id === this.memberModel().memberId) ?? null,
  );
  protected readonly filteredUsers = computed(() => {
    const query = this.searchTerm().trim().toLowerCase();
    if (!query) return this.availableUsers();

    return this.availableUsers().filter((user) => {
      const fullName = `${user.firstName} ${user.lastName}`.toLowerCase();
      return fullName.includes(query) || user.email.toLowerCase().includes(query);
    });
  });

  protected readonly addMemberMutation = injectMutation(() => ({
    mutationFn: (memberId: number) => this.workspaceRepo.addWorkspaceMember(this.data.workspaceId, memberId),
    onSuccess: (member, _variables, _onMutateResult, context) => {
      const queryKey = ['workspace-members', this.data.workspaceId];
      const previousMembers = context.client.getQueryData(queryKey);

      context.client.setQueryData(queryKey, (old: User[] | undefined) => {
        if (!old) return [member];
        if (old.some((existingMember) => existingMember.id === member.id)) return old;
        return [...old, member];
      });

      this.dialogRef.close(member);
      return { previousMembers };
    },
    onSettled: (_data, _error, _variables, _onMutateResult, context) => {
      context.client.invalidateQueries({ queryKey: ['workspace-members', this.data.workspaceId] });
    },
  }));

  addUserToSelection(event: MatAutocompleteSelectedEvent) {
    const selectedUser = this.availableUsers().find((user) => user.id === Number(event.option.value));

    this.memberModel.update((prev) => ({
      ...prev,
      memberId: Number(event.option.value),
    }));

    this.searchTerm.set(
      selectedUser ? `${selectedUser.firstName} ${selectedUser.lastName}` : String(event.option.viewValue),
    );
  }

  clearSelection() {
    this.memberModel.update((prev) => ({
      ...prev,
      memberId: null,
    }));
    this.searchTerm.set('');
  }

  updateSearchTerm(value: string) {
    this.searchTerm.set(value);

    const selectedMember = this.selectedMember();
    if (!selectedMember) return;

    const selectedLabel = `${selectedMember.firstName} ${selectedMember.lastName}`;
    if (value !== selectedLabel) {
      this.memberModel.update((prev) => ({
        ...prev,
        memberId: null,
      }));
    }
  }

  save(event: SubmitEvent) {
    event.preventDefault();

    const memberId = this.memberModel().memberId;
    if (!memberId) {
      this.memberForm().markAsTouched();
      return;
    }

    this.addMemberMutation.mutate(memberId);
  }
}
