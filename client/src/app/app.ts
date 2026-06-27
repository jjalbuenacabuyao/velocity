import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  NavigationEnd,
  Params,
  Router,
  RouterOutlet,
} from '@angular/router';
import { RouteParams } from './libs/store';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';

@Component({
  selector: 'vel-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly router = inject(Router);
  private readonly routeParamsStore = inject(RouteParams);

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.syncRouteParams());
  }

  private syncRouteParams() {
    const params = this.collectRouteParams(this.router.routerState.snapshot.root);

    this.routeParamsStore.setWorkspaceId(params['workspaceId'] ?? null);
    this.routeParamsStore.setTeamId(params['teamId'] ?? null);
    this.routeParamsStore.setIssueId(params['issueId'] ?? null);
  }

  private collectRouteParams(route: ActivatedRouteSnapshot) {
    const params: Params = {};

    for (
      let current: ActivatedRouteSnapshot | null = route;
      current;
      current = current.firstChild
    ) {
      Object.assign(params, current.params);
    }

    return params;
  }
}
