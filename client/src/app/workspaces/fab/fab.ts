import { Component, computed } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus } from '@ng-icons/lucide';
import { NewWorkspacePopover } from '../new-workspace-popover/new-workspace-popover';
import { NewIssueDialog } from '../new-issue-dialog/new-issue-dialog';
import { NewTeamPopover } from '../new-team-popover/new-team-popover';
import { NewProjectPopover } from '../../projects/new-project-popover/new-project-popover';
import { NewSprintPopover } from '../../teams/team-sprints/new-sprint-popover/new-sprint-popover';
import { injectManagedTeams } from '@core/permissions/managed-teams';

@Component({
  selector: 'vel-fab',
  imports: [
    HlmButton,
    HlmDropdownMenuImports,
    NgIcon,
    NewWorkspacePopover,
    NewIssueDialog,
    NewTeamPopover,
    NewProjectPopover,
    NewSprintPopover,
  ],
  templateUrl: './fab.html',
  styleUrl: './fab.css',
  viewProviders: [provideIcons({ lucidePlus })],
})
export class Fab {
  private readonly managedTeams = injectManagedTeams();

  protected readonly canCreate = computed(
    () => !!this.managedTeams.teams()?.length,
  );
}
