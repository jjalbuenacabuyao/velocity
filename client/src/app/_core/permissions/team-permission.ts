import { computed, inject, Signal } from '@angular/core';
import { injectQuery } from '@tanstack/angular-query';
import { params } from '@signality/core';
import { CurrentUserQuery, TeamQuery, UserQuery } from '@core/queries';
import { Issue, TeamRole } from '@_shared/types';

export type TeamPermissions = {
  teamRole: Signal<TeamRole | undefined>;
  isAdmin: Signal<boolean>;
  canManageTeam: Signal<boolean>;
  canManageSprints: Signal<boolean>;
  /** Not a reporter, who sees too few issues to plan with. */
  canPlanSprints: Signal<boolean>;
  /** Not a reporter: they count issues that one can't see. */
  canSeeReports: Signal<boolean>;
  /** A reporter sees, and has counted, only the issues they reported. */
  seesOwnIssuesOnly: Signal<boolean>;
  /** Edit an issue's properties (admin, lead/member, or the reporter's own). */
  canEditIssue: (issue: Issue | undefined) => boolean;
  /** Edit an issue's dependencies (admin or lead/member; never a reporter). */
  canEditDependencies: Signal<boolean>;
};

/** For the team in the route, or the one `team` returns. */
export function injectTeamPermissions(team?: () => string): TeamPermissions {
  const currentUserQuery = inject(CurrentUserQuery);
  const teamQuery = inject(TeamQuery);
  const userQuery = inject(UserQuery);

  const routeParams = params<{ workspaceId: string; teamId: string }>();
  const workspaceId = computed(() => routeParams().workspaceId);
  const teamId = computed(() => team?.() ?? routeParams().teamId);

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

  const canManageTeam = computed(() => isAdmin() || teamRole() === 'lead');

  const seesOwnIssuesOnly = computed(
    () =>
      teamRole() === 'reporter' &&
      workspaceMembersQuery.isSuccess() &&
      !isAdmin(),
  );

  const isBeyondReporter = computed(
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
    canPlanSprints: isBeyondReporter,
    canSeeReports: isBeyondReporter,
    seesOwnIssuesOnly,
    canEditIssue,
    canEditDependencies: isBeyondReporter,
  };
}
