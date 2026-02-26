import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { AsyncPipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { ActivatedRoute, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { map, Observable, shareReplay } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { Workspace } from '../../core/types';
import { MatExpansionModule } from '@angular/material/expansion';
import { FloatingActionButton } from '../../workspace/shared/floating-action-button/floating-action-button';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { WorkspaceRepo } from '../../core/services';

@Component({
  selector: 'vel-workspace-layout',
  imports: [
    MatToolbarModule,
    MatButtonModule,
    MatSidenavModule,
    MatListModule,
    MatIconModule,
    AsyncPipe,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    MatExpansionModule,
    FloatingActionButton,
  ],
  templateUrl: './workspace-layout.html',
  styleUrl: './workspace-layout.scss',
})
export class WorkspaceLayout {
  private readonly route = inject(ActivatedRoute);
  private readonly breakpointObserver = inject(BreakpointObserver);
  private readonly workspaceRepo = inject(WorkspaceRepo);

  private readonly workspaceId = Number(this.route.snapshot.paramMap.get('id'));

  private workspaceQuery = injectQuery(() => ({
    queryKey: ['workspace', this.workspaceId],
    queryFn: () => this.workspaceRepo.getWorkspaceById(this.workspaceId),
  }));

  workspace = this.workspaceQuery.data;

  isHandset$: Observable<boolean> = this.breakpointObserver.observe(Breakpoints.Handset).pipe(
    map((result) => result.matches),
    shareReplay(),
  );
}
