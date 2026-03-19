import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import supabase from '../auth/supabase';

export const guestGuardGuard: CanActivateFn = async () => {
  const router = inject(Router);

  const { data } = await supabase.auth.getSession();

  if (data.session) {
    await router.navigate(['/home/scrumsheet']); //TODO: Redirect to dashboard
    return false;
  }

  return true;
};
