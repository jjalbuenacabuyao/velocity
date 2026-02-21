import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import supabase from '../auth/supabase';

export const authGuardGuard: CanActivateFn = async () => {
  const router = inject(Router);

  const { data } = await supabase.auth.getSession();

  if (!data.session) {
    await router.navigate(['/login']);
    return false;
  }

  return true;
};
