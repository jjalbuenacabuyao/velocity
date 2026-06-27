import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Sidebar } from './sidebar/sidebar';
import { Header } from './header/header';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import { RouterOutlet } from '@angular/router';
import {
  CurrentUserQuery,
  IssueQuery,
  WorkspaceQuery,
} from '../../libs/queries';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { RouteParams } from '../../libs/store';

@Component({
  selector: 'vel-shell',
  imports: [Sidebar, Header, HlmSidebarImports, RouterOutlet],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shell {
  private routeParams = inject(RouteParams);
  private workspaceQueryService = inject(WorkspaceQuery);
  private currentUserQuery = inject(CurrentUserQuery);
  private issueQueryService = inject(IssueQuery);

  private readonly workspaceId = this.routeParams.workspaceId;
  private readonly issueId = this.routeParams.issueId;

  readonly workspaceQuery = injectQuery(() => ({
    ...this.workspaceQueryService.getById(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== null,
  }));
  readonly workspace = this.workspaceQuery.data;

  readonly teamsQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMyTeams(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== null,
  }));
  readonly teams = this.teamsQuery.data;

  readonly issueQuery = injectQuery(() => ({
    ...this.issueQueryService.getIssueById(
      this.workspaceId()!,
      this.issueId()!,
    ),
    enabled: this.workspaceId() !== null && this.issueId() !== null,
  }));
  readonly issue = this.issueQuery.data;
}
