import { inject, Injectable } from '@angular/core';
import { CurrentUserRepo } from '@core/api/current-user-repo';
import { CurrentUserQuery } from '@core/queries';
import { mutationOptions } from '@tanstack/angular-query-experimental';
import { UpdateCurrentUserRequest, User } from '@_shared/types';

@Injectable({
  providedIn: 'root',
})
export class UserMutation {
  private currentUserRepo = inject(CurrentUserRepo);
  private currentUserQuery = inject(CurrentUserQuery);

  deleteAccount() {
    return mutationOptions({
      mutationKey: ['user', 'deleteAccount'],
      mutationFn: () => this.currentUserRepo.deleteMe(),
    });
  }

  updateThumbnail() {
    return mutationOptions({
      mutationKey: ['user', 'updateThumbnail'],
      mutationFn: (req: UpdateCurrentUserRequest) =>
        this.currentUserRepo.updateMe(req),
      onMutate: (vars, context) => {
        const meKey = this.currentUserQuery.keys.me;
        const prev = context.client.getQueryData(meKey);

        context.client.setQueryData(meKey, (old: User) => ({
          ...old,
          thumbnail: vars.thumbnail,
        }));

        return { prev };
      },
      onError: (error, vars, onMutateResult, context) => {
        context.client.setQueryData(
          this.currentUserQuery.keys.me,
          onMutateResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.currentUserQuery.keys.me,
        });
      },
    });
  }
}
