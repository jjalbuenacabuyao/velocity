import { OverlayModule } from '@angular/cdk/overlay';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { WorkspaceQueries } from '@core/queries';
import { WorkspaceStore } from '@core/store';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { MatTooltipModule } from '@angular/material/tooltip';

@Component({
  selector: 'vel-workspace-switcher',
  imports: [OverlayModule, MatIconModule, MatListModule, RouterLink, MatTooltipModule],
  templateUrl: './workspace-switcher.html',
  styleUrl: './workspace-switcher.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkspaceSwitcher {
  private readonly route = inject(ActivatedRoute);
  private readonly workspaceQueries = inject(WorkspaceQueries);
  private readonly workspaceStore = inject(WorkspaceStore);

  protected readonly isOverlayOpen = signal(false);
  protected readonly workspace = this.workspaceStore.workspace;
  private readonly routeWorkspaceId = toSignal(
    this.route.paramMap.pipe(map((params) => Number(params.get('workspaceId')))),
    {
      initialValue: Number(this.route.snapshot.paramMap.get('workspaceId')),
    },
  );
  protected readonly workspacesQuery = injectQuery(() => this.workspaceQueries.mine());
  protected readonly workspaces = computed(() => this.workspacesQuery.data() ?? []);
  protected readonly currentWorkspaceId = computed(() => {
    const workspaceId = this.routeWorkspaceId();
    return Number.isFinite(workspaceId) && workspaceId > 0
      ? workspaceId
      : (this.workspace()?.id ?? null);
  });
  protected readonly workspaceTitle = computed(() => {
    const currentWorkspaceId = this.currentWorkspaceId();
    const currentWorkspace = this.workspaces().find(
      (workspace) => workspace.id === currentWorkspaceId,
    );
    if (currentWorkspace) return currentWorkspace.name;

    const workspace = this.workspace();
    return workspace?.id === currentWorkspaceId ? workspace.name : 'Workspace';
  });

  protected openOverlay() {
    this.isOverlayOpen.set(true);
  }

  protected closeOverlay() {
    this.isOverlayOpen.set(false);
  }
}
