import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogContent, MatDialogClose } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { DomSanitizer } from '@angular/platform-browser';
import { MinimalIssue } from '@core/types';
import { AssigneeSelection } from '../assignee-selection/assignee-selection';
import { DateSelection } from '../date-selection/date-selection';
import { PriorityLevelSelection } from '../priority-level-selection/priority-level-selection';
import { StatusSelection } from '../status-selection/status-selection';

type IssueDetailDialogData = {
  projectId: number;
  workspaceId: number;
  issue: MinimalIssue;
};

@Component({
  selector: 'vel-issue-detail-dialog',
  imports: [
    MatDialogContent,
    MatButtonModule,
    MatIconModule,
    MatDialogClose,
    StatusSelection,
    PriorityLevelSelection,
    DateSelection,
    AssigneeSelection,
  ],
  templateUrl: './issue-detail-dialog.html',
  styleUrl: './issue-detail-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IssueDetailDialog {
  private readonly data = inject<IssueDetailDialogData>(MAT_DIALOG_DATA);
  readonly sanitizer = inject(DomSanitizer);

  readonly projectId = this.data.projectId;
  readonly workspaceId = this.data.workspaceId;
  readonly issue = this.data.issue;

  protected readonly sanitizedDescription = computed(() =>
    this.sanitizer.bypassSecurityTrustHtml(this.issue.description || ''),
  );
}
