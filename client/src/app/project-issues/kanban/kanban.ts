import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute } from '@angular/router';
import { PriorityLevelQueries, StatusQueries } from '@core/queries';
import { MinimalIssue } from '@core/types';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { IssueDetailDialog } from '../issue-detail-dialog/issue-detail-dialog';

@Component({
  selector: 'vel-kanban',
  imports: [MatCardModule, MatIcon, MatTooltipModule, MatButtonModule, MatMenuModule],
  templateUrl: './kanban.html',
  styleUrl: './kanban.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Kanban {
  private readonly statusQueries = inject(StatusQueries);
  private readonly priorityLevelQueries = inject(PriorityLevelQueries);
  private readonly route = inject(ActivatedRoute);
  private readonly dialog = inject(MatDialog);

  readonly issues = input.required<MinimalIssue[]>();

  readonly issuesByStatus = computed(() => {
    const map = new Map<number, MinimalIssue[]>();
    return this.issues().reduce((acc, issue) => {
      const statusId = issue.statusId;
      if (!acc.has(statusId)) {
        acc.set(statusId, []);
      }
      acc.get(statusId)!.push(issue);
      return acc;
    }, map);
  });

  private readonly projectId = Number(this.route.snapshot.paramMap.get('projectId'));
  private readonly workspaceId = Number(this.route.parent?.snapshot.paramMap.get('workspaceId'));

  private readonly statusQuery = injectQuery(() => ({
    ...this.statusQueries.byProjectId(this.projectId),
  }));
  protected readonly statuses = this.statusQuery.data;

  private readonly priorityLevelsQuery = injectQuery(() => ({
    ...this.priorityLevelQueries.byProjectId(this.projectId),
  }));
  protected readonly priorityLevels = computed(() => this.priorityLevelsQuery.data() ?? []);

  getIssuesByStatus(statusId: number) {
    return this.issuesByStatus().get(statusId) ?? [];
  }

  getPriorityLevelIcon(priorityLevelId: number) {
    const priorityLevel = this.priorityLevels().find((item) => item.id === priorityLevelId);

    switch (priorityLevel?.title.toLowerCase()) {
      case 'low':
        return 'stat_minus_1';
      case 'medium':
        return 'remove';
      case 'high':
        return 'stat_1';
      case 'urgent':
        return 'stat_2';
      default:
        return 'remove';
    }
  }

  getPriorityLevelTitle(priorityLevelId: number) {
    const priorityLevel = this.priorityLevels().find((item) => item.id === priorityLevelId);
    return priorityLevel?.title ?? 'No Priority';
  }

  visibleAssignees(issue: MinimalIssue) {
    return issue.assignees.slice(0, 2);
  }

  assigneeInitials(firstName: string, lastName: string, email: string) {
    const initials = `${firstName[0] ?? ''}${lastName[0] ?? ''}`.trim();
    return initials || email.slice(0, 2).toUpperCase();
  }

  openIssue(issue: MinimalIssue) {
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
}
