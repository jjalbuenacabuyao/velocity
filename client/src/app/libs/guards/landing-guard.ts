import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { supabase } from '../auth';

// The landing page is for signed-out visitors. Authenticated users go straight
// to their workspace, preserving the previous `redirectTo` behaviour of `''`.
export const landingGuard: CanActivateFn = async () => {
  const router = inject(Router);

  const { data } = await supabase.auth.getSession();

  if (data.session) {
    return router.createUrlTree(['/workspaces']);
  }

  return true;
};
