import { Component, computed, effect, inject } from '@angular/core';
import { MatToolbarModule } from '@angular/material/toolbar';
import { ActivatedRoute } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { MatIconModule } from '@angular/material/icon';
import { StatusSelection } from './status-selection/status-selection';
import { MatButtonModule } from '@angular/material/button';
import { PriorityLevelSelection } from './priority-level-selection/priority-level-selection';
import { WorkspaceStore } from '@core/store';
import { IssueRepo, StatusRepo, TagRepo } from '@core/services';
import { DateSelection } from './date-selection/date-selection';
import { QueryKeys } from './_store/query-keys';
import { MatDialog } from '@angular/material/dialog';
import { IssueFormDialog } from '@_ui/issue-form-dialog/issue-form-dialog';
import { PriorityLevelRepo } from '@core/services/priority-level-repo';
import { LabelSelection } from './label-selection/label-selection';

@Component({
  selector: 'vel-issues',
  imports: [
    MatToolbarModule,
    MatIconModule,
    MatButtonModule,
    StatusSelection,
    PriorityLevelSelection,
    DateSelection,
    LabelSelection,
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
  private readonly tagRepo = inject(TagRepo);
  private readonly queryKeys = inject(QueryKeys);
  private readonly dialog = inject(MatDialog);

  private readonly workspaceStore = inject(WorkspaceStore);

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

  private readonly statusesQuery = injectQuery(() => ({
    queryKey: ['statuses', this.projectId],
    queryFn: () => this.statusRepo.getStatusesByProjectId(this.projectId),
    staleTime: 5 * 60 * 1000,
  }));
  protected readonly statusOptions = computed(() => this.statusesQuery.data() ?? []);

  private readonly priorityLevelsQuery = injectQuery(() => ({
    queryKey: ['priority-levels', this.projectId],
    queryFn: () => this.priorityLevelRepo.getPriorityLevelsByProjectId(this.projectId),
    staleTime: 5 * 60 * 1000,
  }));
  protected readonly priorityLevelOptions = computed(() => this.priorityLevelsQuery.data() ?? []);
  private readonly tagsQuery = injectQuery(() => {
    const projectName = this.project()?.name;

    return {
      queryKey: ['tags', this.projectId, projectName],
      enabled: !!projectName,
      queryFn: () => this.tagRepo.getTagsByProjectName(projectName!),
      staleTime: 5 * 60 * 1000,
    };
  });
  protected readonly tagOptions = computed(() => this.tagsQuery.data() ?? []);

  addNewIssue() {
    const dialogRef = this.dialog.open(IssueFormDialog, {
      maxHeight: '80vh',
    })
  }
}
