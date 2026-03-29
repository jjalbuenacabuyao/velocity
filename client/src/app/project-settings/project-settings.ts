import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatToolbar } from "@angular/material/toolbar";
import { NavigationToggle } from "@_shared/navigation/navigation-toggle";
import { ProfileMenu } from "@_shared/profile-menu/profile-menu";
import { PriorityLevelSettings } from "./priority-level-settings/priority-level-settings";

@Component({
  selector: 'vel-project-settings',
  imports: [MatToolbar, NavigationToggle, ProfileMenu, PriorityLevelSettings],
  templateUrl: './project-settings.html',
  styleUrl: './project-settings.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectSettings {

}
