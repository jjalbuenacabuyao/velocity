import { Component, computed, effect, inject, signal } from '@angular/core';
import {
  injectMutation,
  injectQuery,
} from '@tanstack/angular-query-experimental';
import { params, title } from '@signality/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideSearch, lucideTrash, lucideUsers } from '@ng-icons/lucide';
import { EmptyState } from '@_shared/ui-widgets/empty-state/empty-state';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSelectImports } from '@spartan-ng/helm/select';
import { HlmAlertDialogImports } from '@spartan-ng/helm/alert-dialog';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { CurrentUserQuery, UserQuery } from '@core/queries';
import { WorkspaceMemberMutation } from '@core/mutations';
import { UserAvatar } from '@_shared/ui-widgets/user-avatar/user-avatar';
import { WorkspaceMember, WorkspaceRole } from '@_shared/types';
import { InviteDialog } from '@_shared/ui-widgets/invite-dialog/invite-dialog';
import { PendingInvitations } from '@_shared/ui-widgets/pending-invitations/pending-invitations';

@Component({
  selector: 'vel-workspace-members',
  imports: [
    HlmTableImports,
    HlmSkeletonImports,
    HlmButtonImports,
    HlmSelectImports,
    HlmAlertDialogImports,
    HlmIconImports,
    HlmInputGroupImports,
    NgIcon,
    UserAvatar,
    InviteDialog,
    PendingInvitations,
    EmptyState,
  ],
  templateUrl: './workspace-members.html',
  styleUrl: './workspace-members.css',
  providers: [provideIcons({ lucideTrash, lucideSearch })],
})
export class WorkspaceMembers {
  protected readonly usersIcon = lucideUsers;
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
    () =>
      this.members()?.filter((member) => member.role === 'admin').length ?? 0,
  );

  readonly isPending = computed(() => this.membersQuery.isPending());
  protected readonly skeletonRows = [0, 1, 2, 3];

  private readonly pageTitle = title();
  private readonly syncPageTitle = effect(() => {
    this.pageTitle.set('Members');
  });
  protected readonly roleOptions: WorkspaceRole[] = ['admin', 'member'];

  readonly search = signal('');

  readonly filteredMembers = computed(() => {
    const members = this.members();
    if (!members) return [];

    const search = this.search().trim().toLowerCase();
    if (search === '') return members;

    return members.filter(
      (member) =>
        this.memberName(member).toLowerCase().includes(search) ||
        member.email.toLowerCase().includes(search),
    );
  });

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

  updateSearch(value: string) {
    this.search.set(value);
  }
}
