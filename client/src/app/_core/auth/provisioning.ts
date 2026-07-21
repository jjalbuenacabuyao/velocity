import { inject, Service } from '@angular/core';
import { UserRepo } from '@core/api/user-repo';
import { supabase } from './supabase';

/**
 * Ensures the current Supabase-authenticated user has a corresponding row in the
 * app database. With email confirmation enabled, signup no longer yields a
 * session, so provisioning can no longer happen inline at signup — it is deferred
 * to whenever the user first holds a confirmed session (the email-confirmation
 * callback, and login as a self-healing fallback).
 *
 * The backend /api/signup is idempotent and derives identity from the bearer
 * token, so calling this more than once is safe.
 */
@Service()
export class AuthProvisioning {
  private readonly userRepo = inject(UserRepo);

  async ensureCurrentUserProvisioned(): Promise<void> {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user?.email) return;

    const metadata = (user.user_metadata ?? {}) as {
      first_name?: string;
      last_name?: string;
      full_name?: string;
    };

    const { firstName, lastName } = resolveName(metadata);

    await this.userRepo.signUp({
      firstName,
      lastName,
      email: user.email,
    });
  }
}

function resolveName(metadata: {
  first_name?: string;
  last_name?: string;
  full_name?: string;
}): { firstName: string; lastName: string } {
  if (metadata.first_name || metadata.last_name) {
    return {
      firstName: metadata.first_name ?? '',
      lastName: metadata.last_name ?? '',
    };
  }

  // Fallback for accounts created before structured name metadata: split the
  // full name on the first space.
  const parts = (metadata.full_name ?? '').trim().split(/\s+/);
  return {
    firstName: parts[0] ?? '',
    lastName: parts.slice(1).join(' '),
  };
}
