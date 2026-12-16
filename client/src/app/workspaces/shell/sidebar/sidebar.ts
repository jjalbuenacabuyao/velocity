import {
  ChangeDetectionStrategy,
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
} from '@ng-icons/lucide';
import { matWorkspacesOutline } from '@ng-icons/material-icons/outline';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { Fab } from '../../fab/fab';
import { CurrentUserQuery, UserQuery } from '@core/queries';
import { injectQuery, QueryClient } from '@tanstack/angular-query-experimental';
import {
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
} from '@angular/router';
import { Team, Workspace } from '@_shared/types';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { NewTeamDialog } from '../../new-team-dialog/new-team-dialog';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { HlmCollapsibleImports } from '@spartan-ng/helm/collapsible';
import { params } from '@signality/core';
import { storage } from '@signality/core/browser/storage';
import { UserAvatar } from '@_shared/ui-widgets/user-avatar/user-avatar';
import { findRouteParam } from '@_shared/utils';
import { ChangeThumbnailDialog } from './change-thumbnail-dialog/change-thumbnail-dialog';
import { DeleteAccountAlertDialog } from './delete-account-alert-dialog/delete-account-alert-dialog';
import { supabase } from '@core/auth';
import { filter, map, startWith } from 'rxjs';

const MAX_RECENT_WORKSPACES = 3;

@Component({
  selector: 'vel-sidebar',
  imports: [
    HlmSidebarImports,
    NgIcon,
    HlmComboboxImports,
    HlmDropdownMenuImports,
    Fab,
    RouterLink,
    HlmButtonImports,
    NewTeamDialog,
    HlmTooltipImports,
    HlmCollapsibleImports,
    RouterLinkActive,
    UserAvatar,
    ChangeThumbnailDialog,
    DeleteAccountAlertDialog,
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
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Sidebar {
  private currentUserQuery = inject(CurrentUserQuery);
  private userQuery = inject(UserQuery);
  private router = inject(Router);
  private queryClient = inject(QueryClient);

  readonly workspace = input.required<Workspace>();
  readonly teams = input<Team[] | undefined>();
  readonly teamsLoading = input<boolean>(false);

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

  // Record the active workspace as most-recent whenever it changes (MRU, capped).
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

  // Recent workspaces in MRU order, resolved against the live list (drops any
  // stored id that no longer exists / isn't accessible). Excludes the currently
  // selected workspace since it's already shown in the trigger.
  readonly recentWorkspaces = computed(() => {
    const currentId = this.workspace().id;
    const byId = new Map((this.workspaces() ?? []).map((w) => [w.id, w]));
    return this.recentIds()
      .filter((id) => id !== currentId)
      .map((id) => byId.get(id))
      .filter((w): w is Workspace => !!w);
  });

  // Everything not already shown elsewhere in the switcher: neither the
  // currently selected workspace (it's in the trigger) nor anything listed under
  // "Recent", so no workspace ever appears in two groups at once.
  readonly otherWorkspaces = computed(() => {
    const currentId = this.workspace().id;
    const recentIds = new Set(this.recentWorkspaces().map((w) => w.id));
    return (this.workspaces() ?? []).filter(
      (w) => w.id !== currentId && !recentIds.has(w.id),
    );
  });

  // Labeled sections for the switcher; empty groups are dropped so their label
  // never renders on its own.
  readonly switcherGroups = computed(() =>
    [
      { label: 'Recent', workspaces: this.recentWorkspaces() },
      { label: 'Workspaces', workspaces: this.otherWorkspaces() },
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

  private readonly activeTeamId = computed(() => {
    this.navigationEnd();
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
    },
  ];

  // Settings is admin-only; it's hidden for members (and the route is guarded).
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
    await supabase.auth.signOut();
    // Drop every cached query so the next account that signs in cannot inherit
    // this user's cached identity/workspaces.
    this.queryClient.clear();
    await this.router.navigate(['/login']);
  }
}
