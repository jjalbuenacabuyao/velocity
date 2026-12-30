import { computed, inject } from '@angular/core';
import { injectQuery } from '@tanstack/angular-query';
import { params } from '@signality/core';
import { CurrentUserQuery, UserQuery } from '@core/queries';
import { Issue } from '@_shared/types';

/**
 * Whether the user may change an issue, whichever of the workspace's teams it
 * is in. `injectTeamPermissions` answers it for the team in the route alone.
 */
export function injectCanEditIssue(): (issue: Issue) => boolean {
  const currentUserQuery = inject(CurrentUserQuery);
  const userQuery = inject(UserQuery);

  const routeParams = params<{ workspaceId: string }>();
  const workspaceId = computed(() => routeParams().workspaceId);

  const meQuery = injectQuery(() => currentUserQuery.getMe());
  const membersQuery = injectQuery(() => ({
    ...userQuery.getWorkspaceMembers(workspaceId() ?? ''),
    enabled: workspaceId() !== undefined,
  }));
  const rolesQuery = injectQuery(() => ({
    ...currentUserQuery.getMyTeamRoles(workspaceId() ?? ''),
    enabled: workspaceId() !== undefined,
  }));

  const meId = computed(() => meQuery.data()?.id);
  const isAdmin = computed(
    () =>
      membersQuery.data()?.find((member) => member.id === meId())?.role ===
      'admin',
  );
  const teamRoles = computed(
    () => new Map(rolesQuery.data()?.map(({ teamId, role }) => [teamId, role])),
  );

  return (issue) => {
    if (isAdmin()) return true;

    switch (teamRoles().get(issue.teamId)) {
      case 'lead':
      case 'member':
        return true;
      case 'reporter':
        return issue.createdById === meId();
      case undefined:
        return false;
    }
  };
}
