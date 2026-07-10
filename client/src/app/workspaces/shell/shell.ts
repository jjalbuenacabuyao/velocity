import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Sidebar } from './sidebar/sidebar';
import { Header } from './header/header';
import { NotFound } from '../../not-found/not-found';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import {
  ActivatedRouteSnapshot,
  NavigationEnd,
  Router,
  RouterOutlet,
} from '@angular/router';
import {
  CurrentUserQuery,
  IssueQuery,
  WorkspaceQuery,
} from '../../libs/queries';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { params } from '@signality/core';
import { filter, map, startWith } from 'rxjs';

function findRouteParam(
  route: ActivatedRouteSnapshot,
  key: string,
): string | undefined {
  return (
    route.params[key] ??
    route.children.reduce<string | undefined>(
      (found, child) => found ?? findRouteParam(child, key),
      undefined,
    )
  );
}

@Component({
  selector: 'vel-shell',
  imports: [
    Sidebar,
    Header,
    HlmSidebarImports,
    HlmSkeletonImports,
    RouterOutlet,
    NotFound,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shell {
  private workspaceQueryService = inject(WorkspaceQuery);
  private currentUserQuery = inject(CurrentUserQuery);
  private issueQueryService = inject(IssueQuery);
  private readonly router = inject(Router);

  protected readonly skeletonNavRows = [0, 1, 2];
  protected readonly skeletonTeamRows = [0, 1, 2];

  private routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  private readonly navigationEnd = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map(() => this.router.url),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );

  private readonly issueId = computed(() => {
    this.navigationEnd();
    return findRouteParam(this.router.routerState.snapshot.root, 'issueId');
  });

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
