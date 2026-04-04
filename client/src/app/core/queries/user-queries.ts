import { inject, Injectable } from '@angular/core';
import { UserRepo } from '@core/services';
import { queryOptions } from '@tanstack/angular-query-experimental';

@Injectable({
  providedIn: 'root',
})
export class UserQueries {
  private readonly userRepo = inject(UserRepo);

  readonly keys = {
    all: ['users'] as const,
    me: ['users', 'me'] as const,
  };
  private readonly staleTime = 5 * 60 * 1000;

  all() {
    return queryOptions({
      queryKey: [this.keys.all],
      queryFn: () => this.userRepo.getAllUsers(),
      staleTime: this.staleTime,
    });
  }

  me() {
    return queryOptions({
      queryKey: [this.keys.me, 'me'],
      queryFn: () => this.userRepo.getMe(),
      staleTime: this.staleTime,
    });
  }
}
