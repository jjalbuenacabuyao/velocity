import { Component, computed, inject } from '@angular/core';
import { WorkspaceNameSettingGroup } from './workspace-name-setting-group/workspace-name-setting-group';
import { WorkspaceQuery } from '../libs/queries';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { StatusSettings } from './status-settings/status-settings';
import { PrioritySettings } from './priority-settings/priority-settings';
import { TagSettings } from './tag-settings/tag-settings';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { params } from '@signality/core';

@Component({
  selector: 'vel-workspace-settings',
  imports: [
    WorkspaceNameSettingGroup,
    StatusSettings,
    PrioritySettings,
    TagSettings,
    HlmSkeletonImports,
  ],
  templateUrl: './workspace-settings.html',
  styleUrl: './workspace-settings.css',
})
export class WorkspaceSettings {
  private workspaceQueryService = inject(WorkspaceQuery);

  private routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly workspaceQuery = injectQuery(() => ({
    ...this.workspaceQueryService.getById(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly workspace = this.workspaceQuery.data;
}
