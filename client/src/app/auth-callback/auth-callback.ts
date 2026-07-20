import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { AuthProvisioning, supabase } from '../libs/auth';

// How long to wait for the Supabase client to parse the confirmation link and
// emit a session before giving up. detectSessionInUrl usually resolves within a
// tick, but the link may be expired/already-used, in which case no session ever
// arrives.
const SESSION_TIMEOUT_MS = 10000;

@Component({
  selector: 'vel-auth-callback',
  imports: [HlmCardImports, HlmButtonImports, RouterLink],
  templateUrl: './auth-callback.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthCallback implements OnInit {
  private readonly router = inject(Router);
  private readonly authProvisioning = inject(AuthProvisioning);

  readonly failed = signal(false);

  async ngOnInit() {
    try {
      const session = await this.waitForSession();
      if (!session) {
        this.failed.set(true);
        return;
      }

      // The user now holds a confirmed session — create/link their DB row before
      // entering the app, since the workspace guards will immediately query
      // /api/me and /api/me/workspaces.
      await this.authProvisioning.ensureCurrentUserProvisioned();

      await this.router.navigate(['/workspaces']);
    } catch {
      this.failed.set(true);
    }
  }

  private waitForSession() {
    return new Promise<import('@supabase/supabase-js').Session | null>(
      (resolve) => {
        let settled = false;
        const finish = (
          session: import('@supabase/supabase-js').Session | null,
        ) => {
          if (settled) return;
          settled = true;
          subscription.unsubscribe();
          clearTimeout(timeout);
          resolve(session);
        };

        // detectSessionInUrl may already have established the session by the time
        // this runs, so check immediately...
        supabase.auth.getSession().then(({ data }) => {
          if (data.session) finish(data.session);
        });

        // ...otherwise wait for the SIGNED_IN event from URL parsing.
        const {
          data: { subscription },
        } = supabase.auth.onAuthStateChange((_event, session) => {
          if (session) finish(session);
        });

        const timeout = setTimeout(() => finish(null), SESSION_TIMEOUT_MS);
      },
    );
  }
}
