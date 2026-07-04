import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { Sidebar } from './sidebar/sidebar';
import { Header } from './header/header';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { RouterOutlet } from '@angular/router';
import {
  CurrentUserQuery,
  IssueQuery,
  WorkspaceQuery,
} from '../../libs/queries';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { params } from '@signality/core';

@Component({
  selector: 'vel-shell',
  imports: [
    Sidebar,
    Header,
    HlmSidebarImports,
    HlmSkeletonImports,
    RouterOutlet,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shell {
  private workspaceQueryService = inject(WorkspaceQuery);
  private currentUserQuery = inject(CurrentUserQuery);
  private issueQueryService = inject(IssueQuery);

  protected readonly skeletonNavRows = [0, 1, 2];
  protected readonly skeletonTeamRows = [0, 1, 2];

  private routeParams = params<{ workspaceId: string; issueId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly issueId = computed(() => this.routeParams().issueId);

  readonly workspaceQuery = injectQuery(() => ({
    ...this.workspaceQueryService.getById(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly workspace = this.workspaceQuery.data;

  readonly teamsQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMyTeams(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly teams = this.teamsQuery.data;

  readonly issueQuery = injectQuery(() => ({
    ...this.issueQueryService.getIssueById(
      this.workspaceId()!,
      this.issueId()!,
    ),
    enabled: this.workspaceId() !== undefined && this.issueId() !== undefined,
  }));
  readonly issue = this.issueQuery.data;
}
