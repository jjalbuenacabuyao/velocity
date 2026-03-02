import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { AsyncPipe } from '@angular/common';
import { Component, effect, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { ActivatedRoute, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { map, Observable, shareReplay } from 'rxjs';
import { MatExpansionModule } from '@angular/material/expansion';
import { FloatingActionButton } from '../../workspace/shared/floating-action-button/floating-action-button';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { WorkspaceRepo } from '../../core/services';
import { WorkspaceStore } from '../../core/store';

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
  templateUrl: './workspaces-layout.html',
  styleUrl: './workspaces-layout.scss',
})
export class WorkspacesLayout {
  private readonly route = inject(ActivatedRoute);
  private readonly breakpointObserver = inject(BreakpointObserver);
  private readonly workspaceRepo = inject(WorkspaceRepo);
  private readonly workspaceStore = inject(WorkspaceStore);

  private readonly workspaceId = Number(this.route.snapshot.paramMap.get('workspaceId'));

  private workspaceQuery = injectQuery(() => ({
    queryKey: ['workspace', this.workspaceId],
    queryFn: () => this.workspaceRepo.getWorkspaceById(this.workspaceId),
  }));

  workspace = this.workspaceStore.workspace;

  isHandset$: Observable<boolean> = this.breakpointObserver.observe(Breakpoints.Handset).pipe(
    map((result) => result.matches),
    shareReplay(),
  );

  private syncWorkspaceStore = effect(() => {
    const isLoading = this.workspaceQuery.isLoading()
    this.workspaceStore.updateIsLoading(isLoading);

    const ws = this.workspaceQuery.data();
    if (isLoading || !ws) return;

    if (ws) this.workspaceStore.updateWorkspace(ws);
  })
}
