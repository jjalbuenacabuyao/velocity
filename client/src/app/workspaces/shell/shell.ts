import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Dialog } from '@angular/cdk/dialog';
import { toSignal } from '@angular/core/rxjs-interop';
import { Sidebar } from './sidebar/sidebar';
import { Header } from './header/header';
import { ChatDrawer } from './chat-drawer/chat-drawer';
import { IssueOverlayPanel } from './issue-overlay/issue-overlay';
import { SearchDialog } from './search-dialog/search-dialog';
import { NewIssueDialog } from '../new-issue-dialog/new-issue-dialog';
import { isPageShortcut, isSearchShortcut } from './shortcuts';
import { NotFound } from '../../not-found/not-found';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import {
  AutomationQuery,
  CurrentUserQuery,
  FavoriteQuery,
  IssueQuery,
  PageQuery,
  SprintQuery,
  ProjectQuery,
  WorkspaceQuery,
} from '@core/queries';
import { injectMutation, injectQuery } from '@tanstack/angular-query';
import { params } from '@signality/core';
import { UserMutation } from '@core/mutations';
import { NotificationRealtime } from '@core/realtime';
import { findRouteParam, localTimeZone } from '@_shared/utils';
import { IssueOrigin } from '@core/navigation/issue-origin';
import { IssueOverlay } from '@core/navigation/issue-overlay';
import { filter, map, startWith } from 'rxjs';

@Component({
  selector: 'vel-shell',
  imports: [
    Sidebar,
    Header,
    ChatDrawer,
    IssueOverlayPanel,
    SearchDialog,
    NewIssueDialog,
    HlmSidebarImports,
    HlmSkeletonImports,
    RouterOutlet,
    NotFound,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
  host: { '(document:keydown)': 'onKeydown($event)' },
})
export class Shell {
  private workspaceQueryService = inject(WorkspaceQuery);
  private currentUserQuery = inject(CurrentUserQuery);
  private userMutation = inject(UserMutation);
  private favoriteQueryService = inject(FavoriteQuery);
  private issueQueryService = inject(IssueQuery);
  private projectQueryService = inject(ProjectQuery);
  private pageQueryService = inject(PageQuery);
  private sprintQueryService = inject(SprintQuery);
  private automationQueryService = inject(AutomationQuery);
  private readonly router = inject(Router);
  private readonly issueOrigin = inject(IssueOrigin);
  protected readonly issueOverlay = inject(IssueOverlay);
  private readonly notificationRealtime = inject(NotificationRealtime);
  private readonly destroyRef = inject(DestroyRef);

  private readonly dialogs = inject(Dialog);
  private readonly newIssueDialog = viewChild(NewIssueDialog);

  protected readonly chatOpen = signal(false);
  protected readonly searchOpen = signal(false);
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

  protected readonly teamId = computed(() => {
    this.navigationEnd();
    return findRouteParam(this.router.routerState.snapshot.root, 'teamId');
  });

  private readonly projectId = computed(() => {
    this.navigationEnd();
    return findRouteParam(this.router.routerState.snapshot.root, 'projectId');
  });

  private readonly pageId = computed(() => {
    this.navigationEnd();
    return findRouteParam(this.router.routerState.snapshot.root, 'pageId');
  });

  private readonly automationId = computed(() => {
    this.navigationEnd();
    const id = findRouteParam(
      this.router.routerState.snapshot.root,
      'automationId',
    );

    return id === 'new' ? undefined : id;
  });

  // A sprint is found in its team's list, so the header needs both ids. The
  // route of an issue opened from a sprint doesn't name it.
  private readonly sprintRoute = computed(() => {
    this.navigationEnd();
    const root = this.router.routerState.snapshot.root;
    return (
      this.issueOrigin.openedFromSprint() ?? {
        teamId: findRouteParam(root, 'teamId'),
        sprintId: findRouteParam(root, 'sprintId'),
      }
    );
  });

  readonly workspaceQuery = injectQuery(() => ({
    ...this.workspaceQueryService.getById(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly workspace = this.workspaceQuery.data;

  private readonly featuresQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMyFeatures(),
    enabled: this.workspaceId() !== undefined,
  }));
  protected readonly hasAssistant = computed(
    () => this.featuresQuery.data()?.assistant === true,
  );

  readonly teamsQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMyTeams(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly teams = this.teamsQuery.data;

  private readonly favoritesQuery = injectQuery(() => ({
    ...this.favoriteQueryService.getFavorites(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  protected readonly favorites = computed(
    () => this.favoritesQuery.data() ?? [],
  );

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

  readonly automationQuery = injectQuery(() => ({
    ...this.automationQueryService.getAutomation(
      this.workspaceId()!,
      this.automationId()!,
    ),
    enabled:
      this.workspaceId() !== undefined && this.automationId() !== undefined,
  }));
  readonly automation = this.automationQuery.data;

  private readonly sprintsQuery = injectQuery(() => ({
    ...this.sprintQueryService.getTeamSprints(
      this.workspaceId()!,
      this.sprintRoute().teamId!,
    ),
    enabled:
      this.workspaceId() !== undefined &&
      this.sprintRoute().sprintId !== undefined,
  }));
  readonly sprint = computed(() =>
    this.sprintsQuery
      .data()
      ?.find((sprint) => sprint.id === this.sprintRoute().sprintId),
  );

  private readonly syncRealtime = effect(() => {
    const workspaceId = this.workspaceId();
    if (!workspaceId) return;

    this.notificationRealtime.connect(workspaceId);
  });

  private readonly meQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMe(),
    enabled: this.workspaceId() !== undefined,
  }));
  private readonly timeZoneMutation = injectMutation(() =>
    this.userMutation.updateTimeZone(),
  );

  /** Reminders go out in the morning of wherever the user last was. */
  private readonly syncTimeZone = effect(() => {
    const me = this.meQuery.data();
    const timeZone = localTimeZone();
    if (!me || me.timeZone === timeZone) return;

    untracked(() => this.timeZoneMutation.mutate(timeZone));
  });

  constructor() {
    this.destroyRef.onDestroy(() => this.notificationRealtime.disconnect());
  }

  protected openNewIssue() {
    this.newIssueDialog()?.open();
  }

  protected onKeydown(event: KeyboardEvent) {
    if (event.defaultPrevented || event.repeat || !this.workspace()) return;

    if (isSearchShortcut(event)) {
      event.preventDefault();
      this.searchOpen.update((open) => !open);
      return;
    }

    if (isPageShortcut(event, 'c') && this.dialogs.openDialogs.length === 0) {
      event.preventDefault();
      this.openNewIssue();
    }
  }
}
