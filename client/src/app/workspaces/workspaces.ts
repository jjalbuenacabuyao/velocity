import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatToolbarModule } from '@angular/material/toolbar';
import { ActivatedRoute, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatExpansionModule } from '@angular/material/expansion';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { WorkspaceRepo } from '../core/services';
import { WorkspaceStore } from '../core/store';
import { FloatingActionButton } from './floating-action-button/floating-action-button';
import { Navigation } from '@_shared/navigation/navigation';

@Component({
  selector: 'vel-workspace-layout',
  imports: [
    Navigation,
    MatToolbarModule,
    MatListModule,
    MatIconModule,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    MatExpansionModule,
    FloatingActionButton,
  ],
  templateUrl: './workspaces.html',
  styleUrl: './workspaces.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Workspaces {
  private readonly route = inject(ActivatedRoute);
  private readonly workspaceRepo = inject(WorkspaceRepo);
  private readonly workspaceStore = inject(WorkspaceStore);

  private readonly workspaceId = Number(this.route.snapshot.paramMap.get('workspaceId'));

  private workspaceQuery = injectQuery(() => ({
    queryKey: ['workspace', this.workspaceId],
    queryFn: () => this.workspaceRepo.getWorkspaceById(this.workspaceId),
  }));

  workspace = this.workspaceStore.workspace;

  private syncWorkspaceStore = effect(() => {
    const isLoading = this.workspaceQuery.isLoading();
    this.workspaceStore.updateIsLoading(isLoading);

    const ws = this.workspaceQuery.data();
    if (isLoading || !ws) return;

    if (ws) this.workspaceStore.updateWorkspace(ws);
  });
}
