import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivateFn, Router } from '@angular/router';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { CurrentUserQuery, UserQuery } from '@core/queries';

// Restricts a route to workspace admins. Non-admins are redirected to their
// issues. Relies on `authGuard` running first (user is authenticated).
export const adminGuard: CanActivateFn = async (
  route: ActivatedRouteSnapshot,
) => {
  const router = inject(Router);
  const queryClient = inject(QueryClient);
  const currentUserQuery = inject(CurrentUserQuery);
  const userQuery = inject(UserQuery);

  // `workspaceId` lives on an ancestor route segment — walk up to find it.
  let workspaceId: string | null = null;
  for (
    let current: ActivatedRouteSnapshot | null = route;
    current;
    current = current.parent
  ) {
    const id = current.paramMap.get('workspaceId');
    if (id) {
      workspaceId = id;
      break;
    }
  }

  if (!workspaceId) {
    return router.createUrlTree(['/workspaces']);
  }

  const [me, members] = await Promise.all([
    queryClient.ensureQueryData(currentUserQuery.getMe()),
    queryClient.ensureQueryData(userQuery.getWorkspaceMembers(workspaceId)),
  ]);

  const isAdmin =
    members.find((member) => member.id === me.id)?.role === 'admin';

  if (isAdmin) {
    return true;
  }

  return router.createUrlTree(['/workspaces', workspaceId, 'my-issues']);
};
