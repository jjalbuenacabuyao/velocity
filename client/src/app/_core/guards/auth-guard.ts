import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Session } from '@core/auth';

export const authGuard: CanActivateFn = async (route, state) => {
  const router = inject(Router);
  const session = inject(Session);

  if (!(await session.isSignedIn())) {
    await router.navigate(['/login'], {
      queryParams: { returnUrl: state.url },
    });
    return false;
  }

  return true;
};
