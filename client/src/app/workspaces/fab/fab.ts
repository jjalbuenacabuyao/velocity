import { ChangeDetectionStrategy, Component } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus } from '@ng-icons/lucide';
import { NewWorkspaceDialog } from '../new-workspace-dialog/new-workspace-dialog';
import { NewIssueDialog } from '../new-issue-dialog/new-issue-dialog';
import { NewTeamDialog } from '../new-team-dialog/new-team-dialog';

@Component({
  selector: 'vel-fab',
  imports: [
    HlmButton,
    HlmDropdownMenuImports,
    NgIcon,
    NewWorkspaceDialog,
    NewIssueDialog,
    NewTeamDialog,
  ],
  templateUrl: './fab.html',
  styleUrl: './fab.css',
  viewProviders: [provideIcons({ lucidePlus })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Fab {}
