import { inject, Service, signal } from '@angular/core';
import { AuthRepo } from '@core/api/auth-repo';
import { CurrentUserQuery } from '@core/queries/current-user-query';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { LoginRequest, RegisterRequest } from '@_shared/types';

/**
 * Who is signed in. The server keeps the session in an HTTP-only cookie, so
 * the only way to know is to ask it.
 */
@Service()
export class Session {
  private readonly authRepo = inject(AuthRepo);
  private readonly currentUserQuery = inject(CurrentUserQuery);
  private readonly queryClient = inject(QueryClient);

  private readonly signedInUserId = signal<string | null>(null);
  readonly userId = this.signedInUserId.asReadonly();

  async isSignedIn(): Promise<boolean> {
    try {
      const user = await this.queryClient.ensureQueryData(
        this.currentUserQuery.getMe(),
      );
      this.signedInUserId.set(user.id);

      return true;
    } catch {
      return false;
    }
  }

  // Each of these drops every cached query, so that one account can never
  // inherit another's data.

  async register(req: RegisterRequest): Promise<void> {
    await this.authRepo.register(req);
    this.queryClient.clear();
  }

  async login(req: LoginRequest): Promise<void> {
    await this.authRepo.login(req);
    this.queryClient.clear();
  }

  async logout(): Promise<void> {
    await this.authRepo.logout();
    this.queryClient.clear();
  }
}
