import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRouteSnapshot, NavigationEnd, Router } from '@angular/router';
import { HlmBreadcrumbImports } from '@spartan-ng/helm/breadcrumb';
import { HlmSeparatorImports } from '@spartan-ng/helm/separator';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import { filter, map, startWith } from 'rxjs';
import { Issue, Team, Workspace } from '../../../libs/types';
import { params } from '@signality/core';

type Breadcrumb = {
  label: string;
  link: string;
};

@Component({
  selector: 'vel-header',
  imports: [HlmSidebarImports, HlmSeparatorImports, HlmBreadcrumbImports],
  templateUrl: './header.html',
  styleUrl: './header.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Header {
  private router = inject(Router);

  private routeParams = params<{ teamId: string }>();
  private readonly teamId = computed(() => this.routeParams().teamId);

  readonly workspace = input<Workspace | undefined>();
  readonly teams = input<Team[] | undefined>();
  readonly issue = input<Issue | undefined>();

  private readonly navigationEnd = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map(() => this.router.url),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );

  protected readonly breadcrumbs = computed(() => {
    this.navigationEnd();
    const breadcrumbs: Breadcrumb[] = [];
    this.collectBreadcrumbs(
      this.router.routerState.snapshot.root,
      [],
      breadcrumbs,
    );
    return breadcrumbs;
  });

  private collectBreadcrumbs(
    route: ActivatedRouteSnapshot,
    parentSegments: string[],
    breadcrumbs: Breadcrumb[],
  ) {
    const currentSegments = route.url.map((segment) => segment.path);
    const segments = [...parentSegments, ...currentSegments];
    const label = this.getBreadcrumbLabel(route);

    if (label) {
      breadcrumbs.push({
        label,
        link: `/${segments.join('/')}`,
      });
    }

    for (const child of route.children) {
      this.collectBreadcrumbs(child, segments, breadcrumbs);
    }
  }

  private getBreadcrumbLabel(route: ActivatedRouteSnapshot) {
    const breadcrumb = route.routeConfig?.data?.['breadcrumb'] as
      | string
      | undefined;

    if (route.routeConfig?.path === ':workspaceId') {
      return this.workspace()?.name ?? 'Workspace';
    }

    if (route.routeConfig?.path === 'teams/:teamId') {
      const team = this.teams()?.find((team) => team.id === this.teamId());

      return team?.teamCode ?? breadcrumb;
    }

    if (route.routeConfig?.path === ':issueId') {
      return this.issue()?.issueKey ?? 'Issue';
    }

    return breadcrumb;
  }
}
