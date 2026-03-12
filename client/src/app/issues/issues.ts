import { Component, computed, effect, inject } from '@angular/core';
import { MatToolbarModule } from '@angular/material/toolbar';
import { ActivatedRoute } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { MatIconModule } from '@angular/material/icon';
import { StatusMenu } from './status-menu/status-menu';
import { MatButtonModule } from '@angular/material/button';
import { PriorityLevelRepo } from '../core/services/priority-level-repo';
import { PriorityLevelMenu } from './priority-level-menu/priority-level-menu';
import { PriorityLevelStore, StatusStore, WorkspaceStore } from '@core/store';
import { IssueRepo, StatusRepo } from '@core/services';
import { DateSelection } from './date-selection/date-selection';
import { QueryKeys } from './_store/query-keys';
import { MatDialog } from '@angular/material/dialog';
import { IssueFormDialog } from '@_ui/issue-form-dialog/issue-form-dialog';

@Component({
  selector: 'vel-issues',
  imports: [
    MatToolbarModule,
    MatIconModule,
    MatButtonModule,
    StatusMenu,
    PriorityLevelMenu,
    DateSelection,
  ],
  templateUrl: './issues.html',
  styleUrl: './issues.scss',
  providers: [QueryKeys],
})
export class Issues {
  private readonly route = inject(ActivatedRoute);
  private readonly issueRepo = inject(IssueRepo);
  private readonly statusRepo = inject(StatusRepo);
  private readonly priorityLevelRepo = inject(PriorityLevelRepo);
  private readonly queryKeys = inject(QueryKeys);
  private readonly dialog = inject(MatDialog);

  private readonly workspaceStore = inject(WorkspaceStore);
  private readonly statusStore = inject(StatusStore);
  private readonly priorityLevelStore = inject(PriorityLevelStore);

  private readonly projectId = Number(this.route.snapshot.paramMap.get('projectId'));

  protected project = computed(() => this.workspaceStore.getWorkspaceProjectById(this.projectId));

  private issuesQueryKey = ['issues', this.projectId];
  private issuesQuery = injectQuery(() => ({
    queryKey: this.issuesQueryKey,
    queryFn: () => this.issueRepo.getIssuesByProjectId(this.projectId),
  }));
  protected issues = this.issuesQuery.data;
  private syncQueryKeys = effect(() => {
    this.queryKeys.setIssuesQueryKey(this.issuesQueryKey);
  });

  private statusQuery = injectQuery(() => ({
    queryKey: ['statuses', this.projectId],
    queryFn: () => this.statusRepo.getStatusesByProjectId(this.projectId),
  }));
  private syncStatusStore = effect(() => {
    const isLoading = this.statusQuery.isLoading();
    this.statusStore.updateIsLoading(isLoading);

    const statuses = this.statusQuery.data();
    if (isLoading || !statuses) return;

    this.statusStore.updateStatuses(statuses);
  });

  private priorityLevelsQuery = injectQuery(() => ({
    queryKey: ['priority-levels', this.projectId],
    queryFn: () => this.priorityLevelRepo.getPriorityLevelsByProjectId(this.projectId),
  }));

  private syncPriorityLevelStore = effect(() => {
    const isLoading = this.priorityLevelsQuery.isLoading();
    this.priorityLevelStore.updateIsLoading(isLoading);

    const pls = this.priorityLevelsQuery.data();
    if (isLoading || !pls) return;

    this.priorityLevelStore.updatePriorityLevels(pls);
  });

  addNewIssue() {
    const dialogRef = this.dialog.open(IssueFormDialog, {
      maxHeight: '80vh',
    })
  }
}
