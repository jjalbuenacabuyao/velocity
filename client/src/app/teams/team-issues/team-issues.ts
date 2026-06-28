import { Component, signal } from '@angular/core';
import { Board } from './board/board';
import { IssueGroup } from './issue-group/issue-group';
import { TeamIssuesViewSettings } from './team-issues-view-settings/team-issues-view-settings';
import {
  DEFAULT_ISSUE_VIEW_SETTINGS,
  IssueViewSettings,
} from './team-issues-view-settings/issue-view-settings';

@Component({
  selector: 'vel-team-issues',
  imports: [Board, IssueGroup, TeamIssuesViewSettings],
  templateUrl: './team-issues.html',
  styleUrl: './team-issues.css',
})
export class TeamIssues {
  readonly viewSettings = signal<IssueViewSettings>(
    DEFAULT_ISSUE_VIEW_SETTINGS,
  );
}
