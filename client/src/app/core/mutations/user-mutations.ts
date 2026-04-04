import { inject, Injectable } from '@angular/core';
import { UserQueries } from '@core/queries';
import { UserRepo } from '@core/services';
import { CreateUserRequest, UpdateUserRequest } from '@core/types';
import { mutationOptions, QueryClient } from '@tanstack/angular-query-experimental';

@Injectable({
  providedIn: 'root',
})
export class UserMutations {
  private readonly userRepo = inject(UserRepo);
  private readonly queryClient = inject(QueryClient);
  private readonly userQueries = inject(UserQueries);

  create() {
    return mutationOptions({
      mutationKey: ['users', 'create'],
      mutationFn: (req: CreateUserRequest) => this.userRepo.createUser(req),
    });
  }

  update() {
    return mutationOptions({
      mutationKey: ['users', 'update'],
      mutationFn: (req: UpdateUserRequest) => this.userRepo.updateUser(req),
      onSuccess: () => {
        this.queryClient.invalidateQueries({
          queryKey: this.userQueries.keys.me,
        });
      },
    });
  }
}
