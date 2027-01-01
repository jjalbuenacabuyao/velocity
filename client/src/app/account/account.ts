import { Component, inject } from '@angular/core';
import { injectQuery } from '@tanstack/angular-query';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { injectPageTitle } from '@core/navigation/page-title';
import { CurrentUserQuery } from '@core/queries';
import { UserAvatar } from '@_shared/ui-widgets/user-avatar/user-avatar';
import { SettingGroup } from '../workspace-settings/setting-group/setting-group';
import { SettingItem } from '../workspace-settings/setting-wrapper/setting-item';
import { AccountName } from './account-name/account-name';
import { AccountNotifications } from './account-notifications/account-notifications';
import { ChangeEmailDialog } from './change-email-dialog/change-email-dialog';
import { ChangePasswordDialog } from './change-password-dialog/change-password-dialog';
import { ChangeThumbnailDialog } from './change-thumbnail-dialog/change-thumbnail-dialog';
import { DeleteAccountAlertDialog } from './delete-account-alert-dialog/delete-account-alert-dialog';

@Component({
  selector: 'vel-account',
  imports: [
    AccountName,
    AccountNotifications,
    ChangeEmailDialog,
    ChangePasswordDialog,
    ChangeThumbnailDialog,
    DeleteAccountAlertDialog,
    HlmButtonImports,
    HlmSkeletonImports,
    SettingGroup,
    SettingItem,
    UserAvatar,
  ],
  templateUrl: './account.html',
})
export class Account {
  private readonly currentUserQuery = inject(CurrentUserQuery);
  private readonly syncPageTitle = injectPageTitle(() => 'Account');

  private readonly meQuery = injectQuery(() => this.currentUserQuery.getMe());
  protected readonly me = this.meQuery.data;
}
