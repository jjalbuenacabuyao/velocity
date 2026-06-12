import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { IssueQuery } from '../../libs/queries';
import { injectQuery } from '@tanstack/angular-query-experimental';

@Component({
  selector: 'vel-team-issues',
  imports: [],
  templateUrl: './team-issues.html',
  styleUrl: './team-issues.css',
})
export class TeamIssues {
  private activatedRoute = inject(ActivatedRoute);
  private issueQueryService = inject(IssueQuery);

  private readonly workspaceId = this.activatedRoute.snapshot.paramMap.get('workspaceId');
  private readonly teamId = this.activatedRoute.snapshot.paramMap.get('teamId');

  readonly issueQuery = injectQuery(() => ({
    ...this.issueQueryService.getTeamIssues(this.workspaceId!, this.teamId!)
  }));
  readonly teamIssues = this.issueQuery.data;
}
