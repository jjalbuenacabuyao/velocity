import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatToolbarModule } from '@angular/material/toolbar';
import { ActivatedRoute, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatExpansionModule } from '@angular/material/expansion';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { map } from 'rxjs';
import { WorkspaceQueries, TeamQueries } from '@core/queries';
import { WorkspaceStore } from '../core/store';
import { FloatingActionButton } from './floating-action-button/floating-action-button';
import { Navigation } from '@_shared/navigation/navigation';
import { MatButtonModule } from '@angular/material/button';
import { WorkspaceSwitcher } from './workspace-switcher/workspace-switcher';
import { title } from '@signality/core';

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
  private readonly workspaceQueries = inject(WorkspaceQueries);
  private readonly teamQueries = inject(TeamQueries);
  private readonly workspaceStore = inject(WorkspaceStore);
  private readonly manuallyExpandedTeamIds = signal(new Set<number>());

  protected readonly workspaceId = toSignal(
    this.route.paramMap.pipe(map((params) => Number(params.get('id')))),
    {
      initialValue: Number(this.route.snapshot.paramMap.get('id')),
    },
  );

  private readonly hasValidWorkspaceId = computed(
    () => Number.isFinite(this.workspaceId()) && this.workspaceId() > 0,
  );

  private readonly workspaceQuery = injectQuery(() => ({
    ...this.workspaceQueries.byId(this.workspaceId()),
    enabled: this.hasValidWorkspaceId(),
  }));

  protected readonly teamsQuery = injectQuery(() => ({
    ...this.teamQueries.byWorkspaceId(this.workspaceId()),
    enabled: this.hasValidWorkspaceId(),
  }));

  protected readonly workspace = this.workspaceStore.workspace;
  protected readonly teams = computed(() => this.teamsQuery.data() ?? []);
  private readonly pageTitle = title();

  private readonly syncPageTitle = effect(() => {
    const workspace = this.workspace();
    if (workspace) {
      this.pageTitle.set(workspace.name);
    }
  });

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
    if (ws) {
      this.workspaceStore.updateWorkspace(ws);
    }

    const teams = this.teamsQuery.data();
    if (teams) {
      this.workspaceStore.updateWorkspaceTeams(teams);
    }
  });

  protected isTeamExpanded(teamId: number, hasActiveRoute: boolean): boolean {
    return hasActiveRoute || this.manuallyExpandedTeamIds().has(teamId);
  }

  protected setTeamExpanded(teamId: number, expanded: boolean): void {
    this.manuallyExpandedTeamIds.update((teamIds) => {
      const nextTeamIds = new Set(teamIds);

      if (expanded) {
        nextTeamIds.add(teamId);
      } else {
        nextTeamIds.delete(teamId);
      }

      return nextTeamIds;
    });
  }
}
