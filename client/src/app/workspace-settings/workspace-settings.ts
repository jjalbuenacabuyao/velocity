import { Component, computed, effect, inject } from '@angular/core';
import { WorkspaceNameSettingGroup } from './workspace-name-setting-group/workspace-name-setting-group';
import { CurrentUserQuery, UserQuery, WorkspaceQuery } from '@core/queries';
import { WorkspaceMutation } from '@core/mutations/workspace-mutation';
import {
  injectMutation,
  injectQuery,
} from '@tanstack/angular-query-experimental';
import { StatusSettings } from './status-settings/status-settings';
import { SprintStatusSettings } from './sprint-status-settings/sprint-status-settings';
import { PrioritySettings } from './priority-settings/priority-settings';
import { TagSettings } from './tag-settings/tag-settings';
import { DeleteWorkspaceAlertDialog } from './delete-workspace-alert-dialog/delete-workspace-alert-dialog';
import { SettingGroup } from './setting-group/setting-group';
import { SettingItem } from './setting-wrapper/setting-item';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { params, title } from '@signality/core';

@Component({
  selector: 'vel-workspace-settings',
  imports: [
    WorkspaceNameSettingGroup,
    StatusSettings,
    SprintStatusSettings,
    PrioritySettings,
    TagSettings,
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

  private routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  private readonly pageTitle = title();
  private readonly syncPageTitle = effect(() => {
    this.pageTitle.set('Settings');
  });

  readonly workspaceQuery = injectQuery(() => ({
    ...this.workspaceQueryService.getById(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly workspace = this.workspaceQuery.data;

  private readonly membersQuery = injectQuery(() => ({
    ...this.userQuery.getWorkspaceMembers(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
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
    this.workspaceMutation.update(this.workspaceId() ?? ''),
  );

  protected rename(name: string) {
    this.updateMutation.mutate({ name });
  }
}
