import { inject, Service, signal } from '@angular/core';
import { AuthRepo } from '@core/api/auth-repo';
import { CurrentUserQuery } from '@core/queries/current-user-query';
import { QueryClient } from '@tanstack/angular-query-experimental';
import {
  LoginRequest,
  RegisterRequest,
  ResetPasswordRequest,
} from '@_shared/types';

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

  requestPasswordReset(email: string): Promise<void> {
    return this.authRepo.requestPasswordReset(email);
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

  async resetPassword(req: ResetPasswordRequest): Promise<void> {
    await this.authRepo.resetPassword(req);
    this.queryClient.clear();
  }

  async logout(): Promise<void> {
    await this.authRepo.logout();
    this.queryClient.clear();
  }
}
