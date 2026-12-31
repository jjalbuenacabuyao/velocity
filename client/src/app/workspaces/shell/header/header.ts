import { Component, computed, inject, input, model } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRouteSnapshot, NavigationEnd, Router } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideMoon, lucideSparkles, lucideSun } from '@ng-icons/lucide';
import { HlmBreadcrumbImports } from '@spartan-ng/helm/breadcrumb';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSeparatorImports } from '@spartan-ng/helm/separator';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import { filter, map, startWith } from 'rxjs';
import {
  Automation,
  Favorite,
  FavoriteType,
  Issue,
  Page,
  Project,
  Sprint,
} from '@_shared/types';
import { IssueOrigin } from '@core/navigation/issue-origin';
import { TeamQuery } from '@core/queries';
import { FavoriteButton } from '@_shared/ui-widgets/favorite-button/favorite-button';
import { ThemeStore } from '@_shared/ui-widgets/theme/theme';
import { IssueViewSwitch } from '../issue-view-switch/issue-view-switch';
import { NotificationPopover } from './notification-popover/notification-popover';

type Breadcrumb = {
  label: string;
  link: string;
  keepTrail: boolean;
};

type FavoriteSource = {
  id: string;
  title?: string;
  name?: string;
  teamId?: string | null;
};

function toFavorite(
  type: FavoriteType,
  source: FavoriteSource | undefined,
): Favorite | undefined {
  if (!source) return undefined;

  return {
    type,
    id: source.id,
    teamId: type === 'team' ? source.id : (source.teamId ?? null),
    title: source.title ?? source.name ?? '',
  };
}

@Component({
  selector: 'vel-header',
  imports: [
    HlmSidebarImports,
    HlmSeparatorImports,
    HlmBreadcrumbImports,
    HlmButtonImports,
    FavoriteButton,
    IssueViewSwitch,
    NgIcon,
    NotificationPopover,
  ],
  templateUrl: './header.html',
  styleUrl: './header.css',
  providers: [provideIcons({ lucideMoon, lucideSparkles, lucideSun })],
})
export class Header {
  private router = inject(Router);
  private readonly teamQueryService = inject(TeamQuery);
  private readonly themeStore = inject(ThemeStore);
  private readonly issueOrigin = inject(IssueOrigin);

  protected readonly isDark = computed(
    () => this.themeStore.theme() === 'dark',
  );

  protected toggleTheme() {
    this.themeStore.toggle();
  }

  readonly issue = input<Issue | undefined>();
  readonly project = input<Project | undefined>();
  readonly page = input<Page | undefined>();
  readonly sprint = input<Sprint | undefined>();
  readonly automation = input<Automation | undefined>();
  readonly hasAssistant = input(false);
  readonly chatOpen = model(false);

  private readonly navigationEnd = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map(() => this.router.url),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );

  // The header renders above the team route, so its own params never carry a
  // teamId — walk the snapshot for it, on the same trigger as breadcrumbs().
  private readonly teamRouteParams = computed(() => {
    this.navigationEnd();
    return this.findTeamRouteParams(this.router.routerState.snapshot.root);
  });

  private readonly teamQuery = injectQuery(() => ({
    ...this.teamQueryService.getTeamById(
      this.teamRouteParams()?.workspaceId ?? '',
      this.teamRouteParams()?.teamId ?? '',
    ),
    enabled: this.teamRouteParams() !== undefined,
  }));
  private readonly team = this.teamQuery.data;

  private findTeamRouteParams(
    route: ActivatedRouteSnapshot,
  ): { workspaceId: string; teamId: string } | undefined {
    if (route.routeConfig?.path === ':teamId') {
      const { teamId } = route.params;

      // workspaceId lives on the `workspaces/:workspaceId` ancestor, not the
      // immediate parent (the componentless `teams` container). Angular's
      // default emptyOnly inheritance doesn't copy it onto this snapshot, so
      // walk up until an ancestor carries it.
      let workspaceId: string | undefined;
      for (
        let ancestor: ActivatedRouteSnapshot | null = route.parent;
        ancestor;
        ancestor = ancestor.parent
      ) {
        if (ancestor.params['workspaceId']) {
          workspaceId = ancestor.params['workspaceId'];
          break;
        }
      }

      if (workspaceId && teamId) return { workspaceId, teamId };
    }

    for (const child of route.children) {
      const found = this.findTeamRouteParams(child);
      if (found) return found;
    }

    return undefined;
  }

  protected readonly breadcrumbs = computed(() => {
    this.navigationEnd();
    const breadcrumbs: Breadcrumb[] = [];
    this.collectBreadcrumbs(
      this.router.routerState.snapshot.root,
      [],
      breadcrumbs,
    );

    const workspaceId = this.teamRouteParams()?.workspaceId;
    const origin = this.issueOrigin.openedFromSprint();
    if (workspaceId && origin) {
      const link = `/workspaces/${workspaceId}/teams/${origin.teamId}/sprints`;
      return [
        // The team, without the Issues and the issue that follow it.
        ...breadcrumbs.slice(0, -2),
        { label: 'Sprints', link, keepTrail: false },
        {
          label: this.sprint()?.title ?? 'Sprint',
          link: `${link}/${origin.sprintId}`,
          keepTrail: false,
        },
        ...breadcrumbs.slice(-1),
      ];
    }

    if (workspaceId && this.issueOrigin.openedFromMyIssues()) {
      return [
        {
          label: 'My Issues',
          link: `/workspaces/${workspaceId}/my-issues`,
          keepTrail: false,
        },
        ...breadcrumbs.slice(-1),
      ];
    }

    return breadcrumbs;
  });

  protected readonly keepTrail = computed(
    () => this.breadcrumbs().at(-1)?.keepTrail ?? false,
  );

  protected readonly pageHeading = computed(
    () => this.breadcrumbs().at(-1)?.label,
  );

  protected readonly favorite = computed(() => {
    this.navigationEnd();
    let route = this.router.routerState.snapshot.root;
    while (route.firstChild) route = route.firstChild;

    // A team's home is the empty path under ":teamId".
    switch (route.routeConfig?.path || route.parent?.routeConfig?.path) {
      case ':issueId':
        return toFavorite('issue', this.issue());
      case ':projectId':
        return toFavorite('project', this.project());
      case ':sprintId':
        return toFavorite('sprint', this.sprint());
      case ':pageId':
        return toFavorite('page', this.page());
      case ':teamId':
        return toFavorite('team', this.team());
      default:
        return undefined;
    }
  });

  private collectBreadcrumbs(
    route: ActivatedRouteSnapshot,
    parentSegments: string[],
    breadcrumbs: Breadcrumb[],
  ) {
    const currentSegments = route.url.map((segment) => segment.path);
    const segments = [...parentSegments, ...currentSegments];
    const label = this.getBreadcrumbLabel(route);

    if (route.routeConfig?.path === 'sprint-planning') {
      breadcrumbs.push({
        label: 'Sprints',
        link: `/${[...parentSegments, 'sprints'].join('/')}`,
        keepTrail: false,
      });
    }

    if (label) {
      breadcrumbs.push({
        label,
        link: `/${segments.join('/')}`,
        keepTrail: route.routeConfig?.path === ':pageId',
      });
    }

    for (const child of route.children) {
      this.collectBreadcrumbs(child, segments, breadcrumbs);
    }
  }

  private getBreadcrumbLabel(route: ActivatedRouteSnapshot) {
    const breadcrumb = route.routeConfig?.data?.['breadcrumb'] as
      string | undefined;

    if (route.routeConfig?.path === ':teamId') {
      return this.team()?.teamCode ?? breadcrumb ?? 'Team';
    }

    if (route.routeConfig?.path === ':issueId') {
      return this.issue()?.issueKey ?? 'Issue';
    }

    if (route.routeConfig?.path === ':projectId') {
      return this.project()?.name ?? 'Project';
    }

    if (route.routeConfig?.path === ':sprintId') {
      return this.sprint()?.title ?? 'Sprint';
    }

    if (route.routeConfig?.path === ':pageId') {
      return this.page()?.title ?? 'Page';
    }

    if (route.routeConfig?.path === ':automationId') {
      if (route.params['automationId'] === 'new') return 'New automation';

      return this.automation()?.name ?? 'Automation';
    }

    return breadcrumb;
  }
}
