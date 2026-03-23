import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatToolbarModule } from '@angular/material/toolbar';
import { ActivatedRoute, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatExpansionModule } from '@angular/material/expansion';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { map } from 'rxjs';
import { WorkspaceRepo } from '../core/services';
import { WorkspaceStore } from '../core/store';
import { FloatingActionButton } from './floating-action-button/floating-action-button';
import { Navigation } from '@_shared/navigation/navigation';
import { MatButtonModule } from '@angular/material/button';
import { WorkspaceSwitcher } from './workspace-switcher/workspace-switcher';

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
    MatButtonModule,
    WorkspaceSwitcher,
  ],
  templateUrl: './workspaces.html',
  styleUrl: './workspaces.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Workspaces {
  private readonly route = inject(ActivatedRoute);
  private readonly workspaceRepo = inject(WorkspaceRepo);
  private readonly workspaceStore = inject(WorkspaceStore);

  protected readonly workspaceId = toSignal(
    this.route.paramMap.pipe(map((params) => Number(params.get('workspaceId')))),
    {
      initialValue: Number(this.route.snapshot.paramMap.get('workspaceId')),
    },
  );

  private readonly hasValidWorkspaceId = computed(
    () => Number.isFinite(this.workspaceId()) && this.workspaceId() > 0,
  );

  private readonly workspaceQuery = injectQuery(() => ({
    queryKey: ['workspace', this.workspaceId()],
    queryFn: () => this.workspaceRepo.getWorkspaceById(this.workspaceId()),
    enabled: this.hasValidWorkspaceId(),
  }));

  protected readonly workspace = this.workspaceStore.workspace;

  private readonly syncWorkspaceRoute = effect(() => {
    const workspaceId = this.workspaceId();
    const currentWorkspaceId = this.workspace()?.id ?? null;

    if (!this.hasValidWorkspaceId()) {
      this.workspaceStore.clearWorkspace();
      this.workspaceStore.updateIsLoading(false);
      return;
    }

    if (currentWorkspaceId !== null && currentWorkspaceId !== workspaceId) {
      this.workspaceStore.clearWorkspace();
    }
  });

  private readonly syncWorkspaceStore = effect(() => {
    const isLoading = this.workspaceQuery.isLoading();
    this.workspaceStore.updateIsLoading(isLoading);

    const ws = this.workspaceQuery.data();
    if (isLoading || !ws) return;

    this.workspaceStore.updateWorkspace(ws);
  });
}
