import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { QueryClient } from '@tanstack/angular-query';
import { CurrentUserQuery } from '@core/queries/current-user-query';

export const workspaceRedirectGuard: CanActivateFn = async () => {
  const router = inject(Router);
  const queryClient = inject(QueryClient);
  const currentUserQuery = inject(CurrentUserQuery);

  const workspaces = await queryClient.ensureQueryData(
    currentUserQuery.getMyWorkspaces(),
  );

  if (!workspaces.length) {
    return router.createUrlTree(['/onboarding']);
  }

  return router.createUrlTree(['/workspaces', workspaces[0].id]);
};
