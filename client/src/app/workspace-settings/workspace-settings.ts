import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatToolbar } from '@angular/material/toolbar';
import { NavigationToggle } from '@_shared/navigation/navigation-toggle';
import { ProfileMenu } from '@_shared/profile-menu/profile-menu';
import { PriorityLevelSettings } from './priority-level-settings/priority-level-settings';
import { StatusSettings } from './status-settings/status-settings';

@Component({
  selector: 'vel-workspace-settings',
  imports: [MatToolbar, NavigationToggle, ProfileMenu, StatusSettings, PriorityLevelSettings],
  templateUrl: './workspace-settings.html',
  styleUrl: './workspace-settings.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkspaceSettings {}
