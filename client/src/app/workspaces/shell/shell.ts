import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Sidebar } from './sidebar/sidebar';
import { Header } from './header/header';
import { NotFound } from '../../not-found/not-found';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import {
  CurrentUserQuery,
  IssueQuery,
  PageQuery,
  ProjectQuery,
  WorkspaceQuery,
} from '@core/queries';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { params } from '@signality/core';
import { NotificationRealtime } from '@core/realtime';
import { findRouteParam } from '@_shared/utils';
import { filter, map, startWith } from 'rxjs';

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
  private projectQueryService = inject(ProjectQuery);
  private pageQueryService = inject(PageQuery);
  private readonly router = inject(Router);
  private readonly notificationRealtime = inject(NotificationRealtime);
  private readonly destroyRef = inject(DestroyRef);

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

  private readonly projectId = computed(() => {
    this.navigationEnd();
    return findRouteParam(this.router.routerState.snapshot.root, 'projectId');
  });

  private readonly pageId = computed(() => {
    this.navigationEnd();
    return findRouteParam(this.router.routerState.snapshot.root, 'pageId');
  });

  readonly workspaceQuery = injectQuery(() => ({
    ...this.workspaceQueryService.getById(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly workspace = this.workspaceQuery.data;

  readonly teamsQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMyTeams(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
    // Until teams are on the new server, don't hold the sidebar in its loading
    // state while retrying a request that can't succeed.
    retry: false,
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

  readonly projectQuery = injectQuery(() => ({
    ...this.projectQueryService.getProjectById(
      this.workspaceId()!,
      this.projectId()!,
    ),
    enabled: this.workspaceId() !== undefined && this.projectId() !== undefined,
  }));
  readonly project = this.projectQuery.data;

  readonly pageQuery = injectQuery(() => ({
    ...this.pageQueryService.getPageById(this.workspaceId()!, this.pageId()!),
    enabled: this.workspaceId() !== undefined && this.pageId() !== undefined,
  }));
  readonly page = this.pageQuery.data;

  private readonly syncRealtime = effect(() => {
    const workspaceId = this.workspaceId();
    if (!workspaceId) return;

    this.notificationRealtime.connect(workspaceId);
  });

  constructor() {
    this.destroyRef.onDestroy(() => this.notificationRealtime.disconnect());
  }
}
