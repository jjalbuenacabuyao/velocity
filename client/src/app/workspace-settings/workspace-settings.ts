import { Component, computed, inject, input } from '@angular/core';
import { WorkspaceNameSettingGroup } from './workspace-name-setting-group/workspace-name-setting-group';
import { CurrentUserQuery, UserQuery, WorkspaceQuery } from '@core/queries';
import { WorkspaceMutation } from '@core/mutations/workspace-mutation';
import { injectMutation, injectQuery } from '@tanstack/angular-query';
import { StatusSettings } from './status-settings/status-settings';
import { SprintStatusSettings } from './sprint-status-settings/sprint-status-settings';
import { PrioritySettings } from './priority-settings/priority-settings';
import { TagSettings } from './tag-settings/tag-settings';
import { CustomFieldSettings } from './custom-field-settings/custom-field-settings';
import { IssueTemplateSettings } from './issue-template-settings/issue-template-settings';
import { DeleteWorkspaceAlertDialog } from './delete-workspace-alert-dialog/delete-workspace-alert-dialog';
import { SettingGroup } from './setting-group/setting-group';
import { SettingItem } from './setting-wrapper/setting-item';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { injectPageTitle } from '@core/navigation/page-title';

@Component({
  selector: 'vel-workspace-settings',
  imports: [
    WorkspaceNameSettingGroup,
    StatusSettings,
    SprintStatusSettings,
    PrioritySettings,
    TagSettings,
    CustomFieldSettings,
    IssueTemplateSettings,
    DeleteWorkspaceAlertDialog,
    SettingGroup,
    SettingItem,
    HlmSkeletonImports,
  ],
  templateUrl: './workspace-settings.html',
  styleUrl: './workspace-settings.css',
})
export class WorkspaceSettings {
  private workspaceQueryService = inject(WorkspaceQuery);
  private readonly userQuery = inject(UserQuery);
  private readonly currentUserQuery = inject(CurrentUserQuery);
  private readonly workspaceMutation = inject(WorkspaceMutation);

  readonly workspaceId = input.required<string>();
  private readonly syncPageTitle = injectPageTitle(() => 'Settings');

  readonly workspaceQuery = injectQuery(() => ({
    ...this.workspaceQueryService.getById(this.workspaceId()),
  }));
  readonly workspace = this.workspaceQuery.data;

  private readonly membersQuery = injectQuery(() => ({
    ...this.userQuery.getWorkspaceMembers(this.workspaceId()),
  }));
  private readonly members = this.membersQuery.data;

  private readonly meQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMe(),
  }));
  private readonly me = this.meQuery.data;

  readonly isAdmin = computed(
    () =>
      this.members()?.find((member) => member.id === this.me()?.id)?.role ===
      'admin',
  );

  private readonly updateMutation = injectMutation(() =>
    this.workspaceMutation.update(this.workspaceId()),
  );

  protected rename(name: string) {
    this.updateMutation.mutate({ name });
  }
}
