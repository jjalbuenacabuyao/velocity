import { Component, computed, inject, input } from '@angular/core';
import { injectQuery } from '@tanstack/angular-query';
import { TeamQuery } from '@core/queries';
import { IssueListScope } from '@_shared/ui-widgets/issue-group-feed/issue-group-feed';
import { IssuesPage } from './issues-page/issues-page';
import { injectPageTitle } from '@core/navigation/page-title';

@Component({
  selector: 'vel-team-issues',
  imports: [IssuesPage],
  templateUrl: './team-issues.html',
  styleUrl: './team-issues.css',
  host: { class: 'flex h-full flex-col' },
})
export class TeamIssues {
  private readonly teamQueryService = inject(TeamQuery);
  readonly workspaceId = input.required<string>();
  readonly teamId = input.required<string>();

  private readonly teamQuery = injectQuery(() => ({
    ...this.teamQueryService.getTeamById(this.workspaceId(), this.teamId()),
  }));
  private readonly team = this.teamQuery.data;
  private readonly syncPageTitle = injectPageTitle(() => {
    const team = this.team();

    return team && `${team.teamCode} | Issues`;
  });

  protected readonly feedScope = computed<IssueListScope>(() => ({
    kind: 'team',
    teamId: this.teamId(),
  }));
}
