import { Component, computed, effect, inject } from '@angular/core';
import { params, title } from '@signality/core';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { TeamQuery } from '@core/queries';
import { IssueListScope } from '@_shared/ui-widgets/issue-group-feed/issue-group-feed';
import { IssuesPage } from './issues-page/issues-page';

@Component({
  selector: 'vel-team-issues',
  imports: [IssuesPage],
  templateUrl: './team-issues.html',
  styleUrl: './team-issues.css',
  host: { class: 'flex h-full flex-col' },
})
export class TeamIssues {
  private readonly teamQueryService = inject(TeamQuery);
  private readonly pageTitle = title();
  private readonly routeParams = params<{
    workspaceId: string;
    teamId: string;
  }>();

  private readonly teamQuery = injectQuery(() => ({
    ...this.teamQueryService.getTeamById(
      this.routeParams().workspaceId ?? '',
      this.routeParams().teamId ?? '',
    ),
    enabled:
      this.routeParams().workspaceId !== undefined &&
      this.routeParams().teamId !== undefined,
  }));
  private readonly team = this.teamQuery.data;
  private readonly syncPageTitle = effect(() => {
    const team = this.team();
    if (!team) return;

    this.pageTitle.set(`${team.teamCode} | Issues`);
  });

  protected readonly feedScope = computed<IssueListScope>(() => ({
    kind: 'team',
    teamId: this.routeParams().teamId,
  }));
}
