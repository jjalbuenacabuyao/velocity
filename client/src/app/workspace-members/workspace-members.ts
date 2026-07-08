import { Component, computed, inject } from '@angular/core';
import { injectMutation, injectQuery } from '@tanstack/angular-query-experimental';
import { params } from '@signality/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideTrash } from '@ng-icons/lucide';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSelectImports } from '@spartan-ng/helm/select';
import { HlmAlertDialogImports } from '@spartan-ng/helm/alert-dialog';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { CurrentUserQuery, UserQuery } from '../libs/queries';
import { WorkspaceMemberMutation } from '../libs/mutations';
import { UserAvatar } from '../libs/ui/user-avatar/user-avatar';
import { WorkspaceMember, WorkspaceRole } from '../libs/types';
import { AddMemberDialog } from './add-member-dialog/add-member-dialog';

@Component({
  selector: 'vel-workspace-members',
  imports: [
    HlmTableImports,
    HlmSkeletonImports,
    HlmButtonImports,
    HlmSelectImports,
    HlmAlertDialogImports,
    HlmIconImports,
    NgIcon,
    UserAvatar,
    AddMemberDialog,
  ],
  templateUrl: './workspace-members.html',
  styleUrl: './workspace-members.css',
  providers: [provideIcons({ lucideTrash })],
})
export class WorkspaceMembers {
  private readonly routeParams = params<{ workspaceId: string }>();
  private readonly userQuery = inject(UserQuery);
  private readonly currentUserQuery = inject(CurrentUserQuery);
  private readonly memberMutationService = inject(WorkspaceMemberMutation);

  readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly membersQuery = injectQuery(() => ({
    ...this.userQuery.getWorkspaceMembers(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly members = this.membersQuery.data;

  readonly meQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMe(),
  }));
  readonly me = this.meQuery.data;

  readonly isAdmin = computed(
    () =>
      this.members()?.find((member) => member.id === this.me()?.id)?.role ===
      'admin',
  );

  private readonly adminCount = computed(
    () => this.members()?.filter((member) => member.role === 'admin').length ?? 0,
  );

  readonly isPending = computed(() => this.membersQuery.isPending());
  protected readonly skeletonRows = [0, 1, 2, 3];
  protected readonly roleOptions: WorkspaceRole[] = ['admin', 'member'];

  readonly updateRoleMutation = injectMutation(() => ({
    ...this.memberMutationService.updateRole(this.workspaceId() ?? ''),
  }));
  readonly removeMutation = injectMutation(() => ({
    ...this.memberMutationService.remove(this.workspaceId() ?? ''),
  }));

  // The only admin can't be demoted or removed (the workspace must keep one).
  isLastAdmin(member: WorkspaceMember) {
    return member.role === 'admin' && this.adminCount() <= 1;
  }

  memberName(member: WorkspaceMember) {
    return `${member.firstName} ${member.lastName}`.trim() || member.email;
  }

  changeRole(userId: string, role: WorkspaceRole | null | undefined) {
    if (!role) return;
    this.updateRoleMutation.mutate({ userId, role });
  }

  removeMember(userId: string) {
    this.removeMutation.mutate({ userId });
  }
}
