import { Component, inject } from '@angular/core';
import { WorkspaceNameSettingGroup } from './workspace-name-setting-group/workspace-name-setting-group';
import { RouteParams } from '../libs/store';
import { WorkspaceQuery } from '../libs/queries';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { StatusSettings } from './status-settings/status-settings';
import { PrioritySettings } from './priority-settings/priority-settings';

@Component({
  selector: 'vel-workspace-settings',
  imports: [WorkspaceNameSettingGroup, StatusSettings, PrioritySettings],
  templateUrl: './workspace-settings.html',
  styleUrl: './workspace-settings.css',
})
export class WorkspaceSettings {
  private routeParams = inject(RouteParams);
  private workspaceQueryService = inject(WorkspaceQuery);

  private readonly workspaceId = this.routeParams.workspaceId;

  readonly workspaceQuery = injectQuery(() => ({
    ...this.workspaceQueryService.getById(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== null,
  }));
  readonly workspace = this.workspaceQuery.data;
}
