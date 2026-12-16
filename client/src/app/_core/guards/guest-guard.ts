import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { supabase } from '@core/auth';

export const guestGuard: CanActivateFn = async (route, state) => {
  const router = inject(Router);

  const { data } = await supabase.auth.getSession();

  if (data.session) {
    await router.navigate(['/workspaces']); //TODO: Redirect to dashboard
    return false;
  }

  return true;
};
