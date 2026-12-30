import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Session } from '@core/auth';

export const guestGuard: CanActivateFn = async (route, state) => {
  const router = inject(Router);
  const session = inject(Session);

  if (session.isKnownGuest()) return true;

  if (await session.isSignedIn()) {
    await router.navigate(['/workspaces']); //TODO: Redirect to dashboard
    return false;
  }

  return true;
};
