import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { QueryClient } from '@tanstack/angular-query';
import { CurrentUserQuery } from '@core/queries/current-user-query';
import { UserQuery } from '@core/queries/user-query';
import { findRouteParam } from '@_shared/utils/find-route-param';

/**
 * Keeps a team's reporters out of its sprint planning, where all but their own
 * issues would be missing, and out of its reports, which count all of them.
 */
export const planningGuard: CanActivateFn = async (route, state) => {
  const router = inject(Router);
  const queryClient = inject(QueryClient);
  const currentUserQuery = inject(CurrentUserQuery);
  const userQuery = inject(UserQuery);

  const workspaceId = findRouteParam(state.root, 'workspaceId') ?? '';
  const teamId = findRouteParam(state.root, 'teamId') ?? '';

  const [me, members, roles] = await Promise.all([
    queryClient.ensureQueryData(currentUserQuery.getMe()),
    queryClient.ensureQueryData(userQuery.getWorkspaceMembers(workspaceId)),
    queryClient.ensureQueryData(currentUserQuery.getMyTeamRoles(workspaceId)),
  ]);
  const isAdmin = members.find(({ id }) => id === me.id)?.role === 'admin';
  const role = roles.find((team) => team.teamId === teamId)?.role;
  if (isAdmin || role !== 'reporter') return true;

  const issueId = route.queryParamMap.get('issue');
  return router.createUrlTree([
    '/workspaces',
    workspaceId,
    'teams',
    teamId,
    ...(issueId ? ['issues', issueId] : ['sprints']),
  ]);
};
