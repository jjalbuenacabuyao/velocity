import { inject, Injectable } from '@angular/core';
import { CurrentUserRepo } from '@core/api/current-user-repo';
import { CurrentUserQuery } from '@core/queries';
import {
  ChangeEmailRequest,
  ChangePasswordRequest,
  CurrentUser,
  UpdateNameRequest,
  UpdateNotificationSettingsRequest,
} from '@_shared/types';
import { mutationOptions } from '@tanstack/angular-query';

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

  updateName() {
    return mutationOptions({
      mutationKey: ['user', 'updateName'],
      scope: { id: 'user-name' },
      mutationFn: (req: UpdateNameRequest) =>
        this.currentUserRepo.updateName(req),
      onSuccess: (user, _req, _result, context) => {
        context.client.setQueryData(this.currentUserQuery.keys.me, user);
        // Issues, comments, member lists and more carry the old name.
        void context.client.invalidateQueries();
      },
    });
  }

  updateNotificationSettings() {
    const key = this.currentUserQuery.keys.me;

    return mutationOptions({
      mutationKey: ['user', 'updateNotificationSettings'],
      scope: { id: 'user-notification-settings' },
      mutationFn: (req: UpdateNotificationSettingsRequest) =>
        this.currentUserRepo.updateNotificationSettings(req),
      onMutate: async (req, context) => {
        await context.client.cancelQueries({ queryKey: key, exact: true });
        const previous = context.client.getQueryData<CurrentUser>(key);
        context.client.setQueryData<CurrentUser>(
          key,
          (me) => me && { ...me, ...req },
        );

        return { previous };
      },
      // Puts back only what this one changed: another switch may have been
      // flipped since.
      onError: (_error, req, result, context) => {
        const previous = result?.previous;
        if (!previous) return;

        context.client.setQueryData<CurrentUser>(
          key,
          (me) =>
            me && {
              ...me,
              ...('emailNotifications' in req && {
                emailNotifications: previous.emailNotifications,
              }),
              ...('dueDateReminders' in req && {
                dueDateReminders: previous.dueDateReminders,
              }),
            },
        );
      },
    });
  }

  updateTimeZone() {
    return mutationOptions({
      mutationKey: ['user', 'updateTimeZone'],
      mutationFn: (timeZone: string) =>
        this.currentUserRepo.updateTimeZone(timeZone),
      onSuccess: (_user, timeZone, _result, context) => {
        context.client.setQueryData<CurrentUser>(
          this.currentUserQuery.keys.me,
          (me) => me && { ...me, timeZone },
        );
      },
    });
  }

  changePassword() {
    return mutationOptions({
      mutationKey: ['user', 'changePassword'],
      mutationFn: (req: ChangePasswordRequest) =>
        this.currentUserRepo.changePassword(req),
    });
  }

  requestEmailChange() {
    return mutationOptions({
      mutationKey: ['user', 'requestEmailChange'],
      mutationFn: (req: ChangeEmailRequest) =>
        this.currentUserRepo.requestEmailChange(req),
    });
  }

  confirmEmailChange() {
    return mutationOptions({
      mutationKey: ['user', 'confirmEmailChange'],
      mutationFn: (token: string) =>
        this.currentUserRepo.confirmEmailChange(token),
      onSuccess: (user, _token, _result, context) => {
        context.client.setQueryData(this.currentUserQuery.keys.me, user);
        // Member lists and the like still carry the old address. The link is
        // used up, so asking about it again would only 404.
        void context.client.invalidateQueries({
          predicate: ({ queryKey }) => queryKey[0] !== 'email-change',
        });
      },
    });
  }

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
