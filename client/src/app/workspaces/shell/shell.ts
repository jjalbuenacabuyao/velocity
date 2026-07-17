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
import {
  ActivatedRouteSnapshot,
  NavigationEnd,
  Router,
  RouterOutlet,
} from '@angular/router';
import {
  CurrentUserQuery,
  IssueQuery,
  ProjectQuery,
  WorkspaceQuery,
} from '../../libs/queries';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { params } from '@signality/core';
import { NotificationRealtime } from '../../libs/realtime';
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
  private projectQueryService = inject(ProjectQuery);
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

  readonly projectQuery = injectQuery(() => ({
    ...this.projectQueryService.getProjectById(
      this.workspaceId()!,
      this.projectId()!,
    ),
    enabled: this.workspaceId() !== undefined && this.projectId() !== undefined,
  }));
  readonly project = this.projectQuery.data;

  private readonly syncRealtime = effect(() => {
    const workspaceId = this.workspaceId();
    if (!workspaceId) return;

    this.notificationRealtime.connect(workspaceId);
  });

  constructor() {
    this.destroyRef.onDestroy(() => this.notificationRealtime.disconnect());
  }
}
