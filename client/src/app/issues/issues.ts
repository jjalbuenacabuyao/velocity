import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { MatToolbarModule } from '@angular/material/toolbar';
import { ActivatedRoute } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { StatusSelection } from './status-selection/status-selection';
import { MatButtonModule } from '@angular/material/button';
import { PriorityLevelSelection } from './priority-level-selection/priority-level-selection';
import { WorkspaceStore } from '@core/store';
import { DateSelection } from './date-selection/date-selection';
import { QueryKeys } from './_store/query-keys';
import { MatDialog } from '@angular/material/dialog';
import { IssueFormDialog } from '@_shared/issue-form-dialog/issue-form-dialog';
import { Mutations } from './_data/mutations';
import { Queries } from './_data/queries';
import { TagSelection } from './tag-selection/tag-selection';
import { ProfileMenu } from '../_shared/profile-menu/profile-menu';
import { RealtimeSync } from './_data/realtime-sync';
import { AssigneeSelection } from './assignee-selection/assignee-selection';
import { IssueMenu } from './issue-menu/issue-menu';
import { MatDividerModule } from '@angular/material/divider';
import { NavigationToggle } from '@_shared/navigation/navigation-toggle';

@Component({
  selector: 'vel-issues',
  imports: [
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
  ],
  templateUrl: './issues.html',
  styleUrl: './issues.scss',
  providers: [QueryKeys, Queries, Mutations, RealtimeSync],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Issues {
  private readonly route = inject(ActivatedRoute);
  private readonly queries = inject(Queries);
  private readonly queryKeys = inject(QueryKeys);
  private readonly dialog = inject(MatDialog);
  private readonly realtimeSync = inject(RealtimeSync);

  private readonly workspaceStore = inject(WorkspaceStore);

  private readonly projectId = Number(this.route.snapshot.paramMap.get('projectId'));

  protected readonly project = computed(() =>
    this.workspaceStore.getWorkspaceProjectById(this.projectId),
  );

  private readonly issuesQueryKey = this.queries.getIssuesQueryKey(this.projectId);
  private readonly issuesQuery = this.queries.issuesQuery(this.projectId);
  protected issues = this.issuesQuery.data;
  private syncQueryKeys = effect(() => {
    this.queryKeys.setIssuesQueryKey(this.issuesQueryKey);
  });

  private readonly statusesQuery = this.queries.statusesQuery(this.projectId);
  protected readonly statusOptions = computed(() => this.statusesQuery.data() ?? []);

  private readonly priorityLevelsQuery = this.queries.priorityLevelsQuery(this.projectId);
  protected readonly priorityLevelOptions = computed(() => this.priorityLevelsQuery.data() ?? []);
  private readonly tagsQuery = this.queries.tagsQuery(this.projectId);
  protected readonly tagOptions = computed(() => this.tagsQuery.data() ?? []);
  private readonly projectMembersQuery = this.queries.projectMembersQuery(this.projectId);
  protected readonly projectMemberOptions = computed(() => this.projectMembersQuery.data() ?? []);

  addNewIssue() {
    this.dialog.open(IssueFormDialog, {
      maxHeight: '80vh',
    });
  }
}
