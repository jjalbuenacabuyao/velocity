import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import {
  LoginRequest,
  RegisterRequest,
  ResetPasswordRequest,
} from '@_shared/types';

@Service()
export class AuthRepo {
  private readonly http = inject(HttpClient);

  register(req: RegisterRequest) {
    return lastValueFrom(this.http.post<void>('/api/register', req));
  }

  login(req: LoginRequest) {
    return lastValueFrom(this.http.post<void>('/api/login', req));
  }

  logout() {
    return lastValueFrom(this.http.post<void>('/api/logout', null));
  }

  requestPasswordReset(email: string) {
    return lastValueFrom(
      this.http.post<void>('/api/forgot-password', { email }),
    );
  }

  checkResetLink(token: string, email: string) {
    return lastValueFrom(
      this.http.get<void>(`/api/reset-password/${encodeURIComponent(token)}`, {
        params: { email },
      }),
    );
  }

  resetPassword(req: ResetPasswordRequest) {
    return lastValueFrom(this.http.post<void>('/api/reset-password', req));
  }
}
