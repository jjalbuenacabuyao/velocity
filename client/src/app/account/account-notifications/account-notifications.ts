import { Component, inject, input } from '@angular/core';
import { injectMutation } from '@tanstack/angular-query';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmSwitchImports } from '@spartan-ng/helm/switch';
import { UserMutation } from '@core/mutations';
import { CurrentUser, UpdateNotificationSettingsRequest } from '@_shared/types';
import { apiErrorMessage } from '@_shared/utils';
import { SettingItem } from '../../workspace-settings/setting-wrapper/setting-item';

@Component({
  selector: 'vel-account-notifications',
  imports: [HlmSwitchImports, SettingItem],
  templateUrl: './account-notifications.html',
  host: { class: 'block' },
})
export class AccountNotifications {
  private readonly userMutation = inject(UserMutation);

  readonly user =
    input.required<
      Pick<CurrentUser, 'emailNotifications' | 'dueDateReminders'>
    >();

  private readonly mutation = injectMutation(() =>
    this.userMutation.updateNotificationSettings(),
  );

  protected save(req: UpdateNotificationSettingsRequest) {
    this.mutation.mutate(req, {
      onError: (error) =>
        toast.error(apiErrorMessage(error, 'Couldn’t change it')),
    });
  }
}
