import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { MatButtonToggleChange, MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatToolbarModule } from '@angular/material/toolbar';
import { ActivatedRoute } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { StatusSelection } from './status-selection/status-selection';
import { MatButtonModule } from '@angular/material/button';
import { PriorityLevelSelection } from './priority-level-selection/priority-level-selection';
import { WorkspaceStore } from '@core/store';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { DateSelection } from './date-selection/date-selection';
import { MatDialog } from '@angular/material/dialog';
import { IssueFormDialog } from '@_shared/issue-form-dialog/issue-form-dialog';
import { IssueQueries } from '@core/queries';
import { TagSelection } from './tag-selection/tag-selection';
import { ProfileMenu } from '../_shared/profile-menu/profile-menu';
import { RealtimeSync } from './_data/realtime-sync';
import { AssigneeSelection } from './assignee-selection/assignee-selection';
import { IssueMenu } from './issue-menu/issue-menu';
import { MatDividerModule } from '@angular/material/divider';
import { NavigationToggle } from '@_shared/navigation/navigation-toggle';
import { MinimalIssue } from '@core/types';
import { IssueDetailDialog } from './issue-detail-dialog/issue-detail-dialog';
import { Kanban } from './kanban/kanban';

type IssueView = 'list' | 'kanban';

const ISSUE_VIEW_STORAGE_KEY = 'project-issues-view';

@Component({
  selector: 'vel-issues',
  imports: [
    MatButtonToggleModule,
    MatToolbarModule,
    MatIconModule,
    MatButtonModule,
    StatusSelection,
    PriorityLevelSelection,
    DateSelection,
    TagSelection,
    AssigneeSelection,
    ProfileMenu,
    IssueMenu,
    MatDividerModule,
    NavigationToggle,
    Kanban,
  ],
  templateUrl: './issues.html',
  styleUrl: './issues.scss',
  providers: [RealtimeSync],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Issues {
  private readonly route = inject(ActivatedRoute);
  private readonly issueQueries = inject(IssueQueries);
  private readonly dialog = inject(MatDialog);
  private readonly workspaceStore = inject(WorkspaceStore);
  private readonly realtimeSync = inject(RealtimeSync);

  private readonly projectId = Number(this.route.snapshot.paramMap.get('projectId'));
  protected readonly workspaceId = Number(this.route.parent?.snapshot.paramMap.get('workspaceId'));

  protected readonly project = computed(() =>
    this.workspaceStore.getWorkspaceProjectById(this.projectId),
  );

  private readonly issuesQuery = injectQuery(() => ({
    ...this.issueQueries.byProjectId(this.projectId),
  }));
  protected issues = this.issuesQuery.data;
  protected readonly view = signal<IssueView>(this.getStoredView());

  private readonly persistView = effect(() => {
    this.storage()?.setItem(ISSUE_VIEW_STORAGE_KEY, this.view());
  });

  addNewIssue() {
    this.dialog.open(IssueFormDialog, {
      width: '48rem',
      maxWidth: '96vw',
      maxHeight: '80vh',
    });
  }

  openIssueDetail(issue: MinimalIssue) {
    this.dialog.open(IssueDetailDialog, {
      data: {
        projectId: this.projectId,
        workspaceId: this.workspaceId,
        issue,
      },
      width: '70dvw',
      maxWidth: '96vw',
      height: '88vh',
      maxHeight: '920px',
      autoFocus: false,
    });
  }

  protected onViewChange(event: MatButtonToggleChange) {
    if (event.value === 'list' || event.value === 'kanban') {
      this.view.set(event.value);
    }
  }

  private getStoredView(): IssueView {
    return this.storage()?.getItem(ISSUE_VIEW_STORAGE_KEY) === 'kanban' ? 'kanban' : 'list';
  }

  private storage() {
    return typeof localStorage === 'undefined' ? null : localStorage;
  }
}
