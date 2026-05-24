import { inject, Injectable } from '@angular/core';
import { UserRepo } from '../api/user';
import { mutationOptions } from '@tanstack/angular-query-experimental';
import { CreateUserRequest } from '../types';

@Injectable({
  providedIn: 'root',
})
export class UserMutation {
  private readonly userRepo = inject(UserRepo);

  create() {
    return mutationOptions({
      mutationKey: ['user', 'create'],
      mutationFn: (req: CreateUserRequest) => this.userRepo.signUp(req),
    });
  }
}
