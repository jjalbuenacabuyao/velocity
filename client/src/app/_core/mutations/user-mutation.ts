import { inject, Injectable } from '@angular/core';
import { CurrentUserRepo } from '@core/api/current-user-repo';
import { CurrentUserQuery } from '@core/queries';
import { mutationOptions } from '@tanstack/angular-query-experimental';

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

  /** Sets the profile picture, or removes it when there is none. */
  updateThumbnail() {
    return mutationOptions({
      mutationKey: ['user', 'updateThumbnail'],
      mutationFn: (picture: Blob | null) =>
        picture
          ? this.currentUserRepo.uploadThumbnail(picture)
          : this.currentUserRepo.removeThumbnail(),
      onSuccess: (user, _vars, _result, context) => {
        context.client.setQueryData(this.currentUserQuery.keys.me, user);
      },
      onSettled: (_data, _error, _vars, _result, context) => {
        context.client.invalidateQueries({
          queryKey: this.currentUserQuery.keys.me,
        });
      },
    });
  }
}
