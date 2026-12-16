import { inject, Service } from '@angular/core';
import { UserRepo } from '@core/api/user-repo';
import { supabase } from './supabase';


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
