import {
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideBox,
  lucideCalendarRange,
  lucideChevronRight,
  lucideChevronsUpDown,
  lucideFileText,
  lucideHouse,
  lucideLayers2,
  lucideOrbit,
  lucidePlus,
  lucideSettings,
  lucideUsers,
  lucideUsersRound,
  lucideWorkflow,
} from '@ng-icons/lucide';
import { matWorkspacesOutline } from '@ng-icons/material-icons/outline';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { Fab } from '../../fab/fab';
import { CurrentUserQuery, UserQuery } from '@core/queries';
import { injectQuery } from '@tanstack/angular-query';
import {
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
} from '@angular/router';
import { Favorite, FavoriteType, Team, Workspace } from '@_shared/types';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { NewTeamPopover } from '../../new-team-popover/new-team-popover';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { HlmCollapsibleImports } from '@spartan-ng/helm/collapsible';
import { params } from '@signality/core';
import { storage } from '@signality/core/browser/storage';
import { UserAvatar } from '@_shared/ui-widgets/user-avatar/user-avatar';
import { findRouteParam } from '@_shared/utils';
import { ChangeThumbnailDialog } from './change-thumbnail-dialog/change-thumbnail-dialog';
import { ChangeEmailDialog } from './change-email-dialog/change-email-dialog';
import { DeleteAccountAlertDialog } from './delete-account-alert-dialog/delete-account-alert-dialog';
import {
  FavoriteLink,
  FavoritesGroup,
} from './favorites-group/favorites-group';
import { Session } from '@core/auth';
import { IssueOrigin } from '@core/navigation/issue-origin';
import { filter, map, startWith } from 'rxjs';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';

const MAX_RECENT_WORKSPACES = 3;
const FAVORITES_SHOWN = 5;

const FAVORITE_ICONS: Record<FavoriteType, string> = {
  issue: lucideLayers2,
  page: lucideFileText,
  project: lucideBox,
  sprint: lucideOrbit,
  team: lucideUsersRound,
};

@Component({
  selector: 'vel-sidebar',
  imports: [
    HlmSidebarImports,
    HlmSkeletonImports,
    NgIcon,
    HlmComboboxImports,
    HlmDropdownMenuImports,
    Fab,
    RouterLink,
    HlmButtonImports,
    NewTeamPopover,
    HlmTooltipImports,
    HlmCollapsibleImports,
    RouterLinkActive,
    UserAvatar,
    ChangeThumbnailDialog,
    ChangeEmailDialog,
    DeleteAccountAlertDialog,
    FavoritesGroup,
  ],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css',
  providers: [
    provideIcons({
      lucideChevronsUpDown,
      lucidePlus,
      lucideChevronRight,
      lucideLayers2,
      lucideBox,
    }),
  ],
})
export class Sidebar {
  private currentUserQuery = inject(CurrentUserQuery);
  private userQuery = inject(UserQuery);
  private router = inject(Router);
  private session = inject(Session);

  readonly workspace = input.required<Workspace>();
  readonly teams = input<Team[] | undefined>();
  readonly teamsLoading = input<boolean>(false);
  readonly favorites = input<Favorite[]>([]);

  protected readonly workspaceIcon = matWorkspacesOutline;

  // Without this the combobox falls back to JSON.stringify-ing the workspace,
  // so searching would match ids and timestamps rather than the name.
  protected readonly workspaceName = (workspace: Workspace) => workspace.name;

  // The selected workspace comes from the shell while the list comes from
  // getMyWorkspaces, so they are never the same object — compare by id instead
  // of the default identity check.
  protected readonly isSameWorkspace = (
    a: Workspace,
    b: Workspace | null | undefined,
  ) => a?.id === b?.id;

  protected goToWorkspace(workspace: Workspace | null | undefined) {
    if (!workspace || workspace.id === this.workspace().id) return;

    this.router.navigate(['/workspaces', workspace.id]);
  }

  protected readonly skeletonRows = [0, 1, 2];

  readonly workspaceQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMyWorkspaces(),
  }));
  readonly workspaces = this.workspaceQuery.data;

  readonly meQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMe(),
  }));
  readonly me = this.meQuery.data;

  private readonly routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  private readonly recentIds = storage<string[]>(
    'velocity:recent-workspaces',
    [],
  );

  private readonly recordRecentWorkspace = effect(() => {
    const id = this.workspaceId();
    if (!id) return;

    untracked(() =>
      this.recentIds.update((ids) =>
        [id, ...ids.filter((existing) => existing !== id)].slice(
          0,
          MAX_RECENT_WORKSPACES,
        ),
      ),
    );
  });

  readonly recentWorkspaces = computed(() => {
    const currentId = this.workspace().id;
    const byId = new Map((this.workspaces() ?? []).map((w) => [w.id, w]));
    return this.recentIds()
      .filter((id) => id !== currentId)
      .map((id) => byId.get(id))
      .filter((w): w is Workspace => !!w);
  });

  // Includes the current one, which the combobox ticks: without it, someone with
  // a single workspace is told that none were found.
  readonly unlistedWorkspaces = computed(() => {
    const recentIds = new Set(this.recentWorkspaces().map((w) => w.id));
    return (this.workspaces() ?? []).filter((w) => !recentIds.has(w.id));
  });

  readonly switcherGroups = computed(() =>
    [
      { label: 'Recent', workspaces: this.recentWorkspaces() },
      { label: 'Workspaces', workspaces: this.unlistedWorkspaces() },
    ].filter((group) => group.workspaces.length > 0),
  );

  // `teamId` belongs to a route several levels below where `Sidebar` sits
  // (outside the router-outlet), and Angular's param inheritance only flows
  // from ancestors to descendants — so it can't be read off this component's
  // own `ActivatedRoute` like `workspaceId` above. Search the whole route
  // tree instead, re-run on every navigation.
  private readonly navigationEnd = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map(() => this.router.url),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );

  protected readonly allFavoritesShown = signal(false);
  protected readonly hasMoreFavorites = computed(
    () => this.favorites().length > FAVORITES_SHOWN,
  );
  protected readonly shownFavorites = computed<FavoriteLink[]>(() =>
    this.favorites()
      .slice(0, this.allFavoritesShown() ? undefined : FAVORITES_SHOWN)
      .map((favorite) => ({
        id: favorite.id,
        title: favorite.title,
        icon: FAVORITE_ICONS[favorite.type],
        routerLink: this.favoriteLink(favorite),
      })),
  );

  // A favorite is the only link highlighted while it is open, though the page
  // is also under Projects, or its team's Issues.
  protected readonly openFavoriteId = computed(() => {
    const path = this.navigationEnd().split(/[?#]/)[0];
    // An issue opened there is a dialog, and the page behind it stays current.
    if (path.includes('/sprint-planning/')) return undefined;

    return this.shownFavorites().find(({ id }) => path.endsWith(`/${id}`))?.id;
  });
  protected readonly isFavoriteOpen = computed(
    () => this.openFavoriteId() !== undefined,
  );

  private favoriteLink({ type, id, teamId }: Favorite): string[] {
    if (type === 'team') return ['teams', id];
    // Everyone in the workspace may open a project, but not its team.
    if (type === 'project' || teamId === null) return [`${type}s`, id];

    return ['teams', teamId, `${type}s`, id];
  }

  private readonly issueOrigin = inject(IssueOrigin);
  private readonly openedFromMyIssues = this.issueOrigin.openedFromMyIssues;

  protected isMainLinkActive(holdsOpenedIssue: boolean, matched: boolean) {
    if (this.isFavoriteOpen()) return false;
    return matched || (holdsOpenedIssue && this.openedFromMyIssues());
  }

  protected isTeamLinkActive(
    teamId: string,
    path: string,
    matched: boolean,
  ): boolean {
    if (this.isFavoriteOpen()) return false;
    // Its route is under Issues, but the person is still in the sprint.
    if (this.issueOrigin.openedFromSprint()?.teamId === teamId) {
      return path === 'sprints';
    }
    return matched && !(path === 'issues' && this.openedFromMyIssues());
  }

  private readonly activeTeamId = computed(() => {
    this.navigationEnd();
    // Such an issue's route is under its team, but it opens no team group.
    if (this.openedFromMyIssues() || this.isFavoriteOpen()) return undefined;
    return findRouteParam(this.router.routerState.snapshot.root, 'teamId');
  });

  // Per-team collapsible open state, controlled by the user. A team absent from
  // the map defaults to "open when it is the active team". Navigating into a
  // team latches it open (see `latchActiveTeam`) so switching pages never
  // collapses an already-open team — only the trigger closes it.
  private readonly expandedTeams = signal<Record<string, boolean>>({});

  private readonly latchActiveTeam = effect(() => {
    const teamId = this.activeTeamId();
    if (!teamId) return;

    untracked(() => {
      if (this.expandedTeams()[teamId]) return;
      this.expandedTeams.update((state) => ({ ...state, [teamId]: true }));
    });
  });

  protected isTeamExpanded(teamId: string): boolean {
    return this.expandedTeams()[teamId] ?? this.activeTeamId() === teamId;
  }

  protected setTeamExpanded(teamId: string, expanded: boolean): void {
    this.expandedTeams.update((state) => ({ ...state, [teamId]: expanded }));
  }

  readonly membersQuery = injectQuery(() => ({
    ...this.userQuery.getWorkspaceMembers(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  private readonly members = this.membersQuery.data;

  // "Settings" is only listed for admins, which is known once both the member
  // list and the current user have loaded. Until then its row is held open by a
  // placeholder, so the Teams below do not drop by a row when it appears.
  readonly isWorkspaceRoleLoading = computed(
    () => this.meQuery.isPending() || this.membersQuery.isPending(),
  );

  readonly isAdmin = computed(
    () =>
      this.members()?.find((member) => member.id === this.me()?.id)?.role ===
      'admin',
  );

  readonly mainLinks = [
    {
      label: 'My Issues',
      icon: lucideLayers2,
      routerLink: ['my-issues'],
      holdsOpenedIssue: true,
    },
  ];

  readonly workspaceLinks = computed(() => [
    {
      label: 'Projects',
      icon: lucideBox,
      routerLink: ['projects'],
      exact: false,
    },
    {
      label: 'Pages',
      icon: lucideFileText,
      routerLink: ['pages'],
      exact: false,
    },
    {
      label: 'Automations',
      icon: lucideWorkflow,
      routerLink: ['automations'],
      exact: false,
    },
    {
      label: 'Teams',
      icon: lucideUsersRound,
      routerLink: ['teams'],
      // Exact match so the link isn't highlighted on team sub-routes
      // (teams/:teamId/...), which have their own nav section below.
      exact: true,
    },
    {
      label: 'Members',
      icon: lucideUsers,
      routerLink: ['members'],
      exact: false,
    },
    ...(this.isAdmin()
      ? [
          {
            label: 'Settings',
            icon: lucideSettings,
            routerLink: ['settings'],
            exact: false,
          },
        ]
      : []),
  ]);

  protected readonly homeIcon = lucideHouse;

  readonly teamLinks = [
    {
      label: 'Issues',
      path: 'issues',
      icon: lucideLayers2,
    },
    {
      label: 'Sprints',
      path: 'sprints',
      icon: lucideOrbit,
    },
    {
      label: 'Projects',
      path: 'projects',
      icon: lucideBox,
    },
    {
      label: 'Pages',
      path: 'pages',
      icon: lucideFileText,
    },
    {
      label: 'Sprint Planning',
      path: 'sprint-planning',
      icon: lucideCalendarRange,
    },
    {
      label: 'Members',
      path: 'members',
      icon: lucideUsers,
    },
  ];

  async logout() {
    await this.session.logout();
    await this.router.navigate(['/login']);
  }
}
