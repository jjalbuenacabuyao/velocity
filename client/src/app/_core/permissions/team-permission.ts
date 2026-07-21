import { computed, inject, Signal } from '@angular/core';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { params } from '@signality/core';
import { CurrentUserQuery, TeamQuery, UserQuery } from '@core/queries';
import { Issue, TeamRole } from '@_shared/types';

export type TeamPermissions = {
  /** The current user's role in the active team, if they are a member. */
  teamRole: Signal<TeamRole | undefined>;
  /** Whether the current user is a workspace admin (a super-role). */
  isAdmin: Signal<boolean>;
  /** Manage members, team info, and sprints (lead or admin). */
  canManageTeam: Signal<boolean>;
  /** Alias for canManageTeam — sprints are lead/admin only. */
  canManageSprints: Signal<boolean>;
  /** Edit an issue's properties (admin, lead/member, or the reporter's own). */
  canEditIssue: (issue: Issue | undefined) => boolean;
  /** Edit an issue's dependencies (admin or lead/member; never a reporter). */
  canEditDependencies: Signal<boolean>;
};

// Resolves the current user's permissions within the team of the active route
// (workspaces/:workspaceId/teams/:teamId). Call as a field initializer so the
// injection context is available, mirroring injectIssueRealtime().
export function injectTeamPermissions(): TeamPermissions {
  const currentUserQuery = inject(CurrentUserQuery);
  const teamQuery = inject(TeamQuery);
  const userQuery = inject(UserQuery);

  const routeParams = params<{ workspaceId: string; teamId: string }>();
  const workspaceId = computed(() => routeParams().workspaceId);
  const teamId = computed(() => routeParams().teamId);

  const meQuery = injectQuery(() => ({ ...currentUserQuery.getMe() }));

  const membersQuery = injectQuery(() => ({
    ...teamQuery.getTeamMembers(workspaceId() ?? '', teamId() ?? ''),
    enabled: workspaceId() !== undefined && teamId() !== undefined,
  }));

  const workspaceMembersQuery = injectQuery(() => ({
    ...userQuery.getWorkspaceMembers(workspaceId() ?? ''),
    enabled: workspaceId() !== undefined,
  }));

  const meId = computed(() => meQuery.data()?.id);

  const isAdmin = computed(() => {
    const id = meId();
    if (!id) return false;
    return (
      workspaceMembersQuery.data()?.find((m) => m.id === id)?.role === 'admin'
    );
  });

  const teamRole = computed<TeamRole | undefined>(() => {
    const id = meId();
    if (!id) return undefined;
    return membersQuery.data()?.find((m) => m.id === id)?.role;
  });

  const canManageTeam = computed(
    () => isAdmin() || teamRole() === 'lead',
  );

  const canEditDependencies = computed(
    () => isAdmin() || teamRole() === 'lead' || teamRole() === 'member',
  );

  const canEditIssue = (issue: Issue | undefined) => {
    if (isAdmin()) return true;
    const role = teamRole();
    if (role === 'lead' || role === 'member') return true;
    if (role === 'reporter') return !!issue && issue.createdById === meId();
    return false;
  };

  return {
    teamRole,
    isAdmin,
    canManageTeam,
    canManageSprints: canManageTeam,
    canEditIssue,
    canEditDependencies,
  };
}
