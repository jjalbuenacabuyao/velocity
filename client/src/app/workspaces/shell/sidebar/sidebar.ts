import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideBox,
  lucideCalendarRange,
  lucideChevronRight,
  lucideChevronsUpDown,
  lucideCommand,
  lucideEllipsis,
  lucideLayers2,
  lucideOrbit,
  lucidePlus,
  lucideSettings,
  lucideUsers,
} from '@ng-icons/lucide';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { Fab } from '../../fab/fab';
import { CurrentUserQuery, UserQuery } from '../../../libs/queries';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { Team, Workspace } from '../../../libs/types';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { NewTeamDialog } from '../../new-team-dialog/new-team-dialog';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { HlmCollapsibleImports } from '@spartan-ng/helm/collapsible';
import { params } from '@signality/core';
import { UserAvatar } from '../../../libs/ui/user-avatar/user-avatar';
import { ChangeThumbnailDialog } from './change-thumbnail-dialog/change-thumbnail-dialog';
import { supabase } from '../../../libs/auth';

@Component({
  selector: 'vel-sidebar',
  imports: [
    HlmSidebarImports,
    NgIcon,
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
  ],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css',
  providers: [
    provideIcons({
      lucideCommand,
      lucideChevronsUpDown,
      lucidePlus,
      lucideChevronRight,
      lucideLayers2,
      lucideBox,
      lucideEllipsis,
    }),
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Sidebar {
  private currentUserQuery = inject(CurrentUserQuery);
  private userQuery = inject(UserQuery);
  private router = inject(Router);

  readonly workspace = input.required<Workspace>();
  readonly teams = input<Team[] | undefined>();
  readonly teamsLoading = input<boolean>(false);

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
    },
    {
      label: 'Members',
      icon: lucideUsers,
      routerLink: ['members'],
    },
    ...(this.isAdmin()
      ? [
          {
            label: 'Settings',
            icon: lucideSettings,
            routerLink: ['settings'],
          },
        ]
      : []),
  ]);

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
      label: 'Sprint Planning',
      path: 'sprint-planning',
      icon: lucideCalendarRange,
    },
    {
      label: 'Projects',
      path: 'projects',
      icon: lucideBox,
    },
    {
      label: 'Members',
      path: 'members',
      icon: lucideUsers,
    },
  ];

  async logout() {
    await supabase.auth.signOut();
    await this.router.navigate(['/login']);
  }
}
