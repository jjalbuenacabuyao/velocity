import { Component, computed, effect, inject } from '@angular/core';
import { MatToolbarModule } from '@angular/material/toolbar';
import { ActivatedRoute } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { StatusRepo } from '../../core/services';
import { MatIconModule } from '@angular/material/icon';
import { IssueRepo } from '../../core/services';
import { PriorityLevelStore, StatusStore, WorkspaceStore } from '../../core/store';
import { StatusMenu } from '../../issues/status-menu/status-menu';
import { MatButtonModule } from '@angular/material/button';
import { PriorityLevelRepo } from '../../core/services/priority-level-repo';
import { PriorityLevelMenu } from '../../issues/priority-level-menu/priority-level-menu';

@Component({
  selector: 'vel-issues-layout',
  imports: [MatToolbarModule, MatIconModule, MatButtonModule, StatusMenu, PriorityLevelMenu],
  templateUrl: './issues-layout.html',
  styleUrl: './issues-layout.scss',
})
export class IssuesLayout {
  private readonly route = inject(ActivatedRoute);
  private readonly issueRepo = inject(IssueRepo);
  private readonly statusRepo = inject(StatusRepo);
  private readonly priorityLevelRepo = inject(PriorityLevelRepo);

  private readonly workspaceStore = inject(WorkspaceStore);
  private readonly statusStore = inject(StatusStore);
  private readonly priorityLevelStore = inject(PriorityLevelStore);

  private readonly projectId = Number(this.route.snapshot.paramMap.get('projectId'));

  protected project = computed(() => this.workspaceStore.getWorkspaceProjectById(this.projectId));

  private issuesQuery = injectQuery(() => ({
    queryKey: ['issues', this.projectId],
    queryFn: () => this.issueRepo.getIssuesByProjectId(this.projectId),
  }));
  protected issues = this.issuesQuery.data;

  private statusQuery = injectQuery(() => ({
    queryKey: ['statuses', this.projectId],
    queryFn: () => this.statusRepo.getStatusesByProjectId(this.projectId),
  }));

  private priorityLevelsQuery = injectQuery(() => ({
    queryKey: ['priority-levels', this.projectId],
    queryFn: () => this.priorityLevelRepo.getPriorityLevelsByProjectId(this.projectId),
  }));

  private syncStatusStore = effect(() => {
    const isLoading = this.statusQuery.isLoading();
    this.statusStore.updateIsLoading(isLoading);

    const statuses = this.statusQuery.data();
    if (isLoading || !statuses) return;

    this.statusStore.updateStatuses(statuses);
  });

  private syncPriorityLevelStore = effect(() => {
    const isLoading = this.priorityLevelsQuery.isLoading();
    this.priorityLevelStore.updateIsLoading(isLoading);

    const pls = this.priorityLevelsQuery.data();
    if (isLoading || !pls) return;

    this.priorityLevelStore.updatePriorityLevels(pls);
  })
}
