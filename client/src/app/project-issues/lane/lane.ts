import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import {
  CdkDragDrop,
  CdkDropList,
  moveItemInArray,
  transferArrayItem,
} from '@angular/cdk/drag-drop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { generateLexicographicalOrder } from '@_shared/lexicographical-order-generator';
import { IssueMutations } from '@core/mutations';
import { IssueQueries } from '@core/queries';
import { PriorityLevel, MinimalIssue, Status } from '@core/types';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { IssueDetailDialog } from '../issue-detail-dialog/issue-detail-dialog';
import { IssueCard } from '../issue-card/issue-card';

@Component({
  selector: 'vel-lane',
  imports: [CdkDropList, MatButtonModule, MatIcon, IssueCard],
  templateUrl: './lane.html',
  styleUrl: './lane.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Lane {
  private readonly dialog = inject(MatDialog);
  private readonly issueMutations = inject(IssueMutations);
  private readonly issueQueries = inject(IssueQueries);

  readonly status = input.required<Status>();
  readonly issues = input.required<MinimalIssue[]>();
  readonly priorityLevels = input.required<PriorityLevel[]>();
  readonly connectedLaneIds = input.required<string[]>();
  readonly projectId = input.required<number>();
  readonly workspaceId = input.required<number>();

  private readonly issuesQueryKey = computed(() =>
    this.issueQueries.keys.byProjectId(this.projectId()),
  );

  readonly dropListId = computed(() => `kanban-lane-${this.status().id}`);
  readonly dropListConnections = computed(() =>
    this.connectedLaneIds().filter((laneId) => laneId !== this.dropListId()),
  );
  readonly statusIssues = computed(() =>
    this.issues()
      .filter((issue) => issue.statusId === this.status().id)
      .slice()
      .sort((left: MinimalIssue, right: MinimalIssue) =>
        this.getIssueOrder(left).localeCompare(this.getIssueOrder(right)),
      ),
  );
  protected readonly openIssueHandler = (issue: MinimalIssue) => this.openIssue(issue);
  protected readonly reorderIssueMutation = injectMutation(() => ({
    ...this.issueMutations.update(this.projectId()),
    onMutate: ({ id, req }, context) => {
      const previousIssues = context.client.getQueryData<MinimalIssue[]>(this.issuesQueryKey());

      context.client.setQueryData<MinimalIssue[]>(this.issuesQueryKey(), (currentIssues = []) =>
        currentIssues.map((issue) =>
          issue.id === id
            ? {
                ...issue,
                statusId: req.statusId ?? issue.statusId,
                order: req.order ?? issue.order,
              }
            : issue,
        ),
      );

      return { previousIssues };
    },
    onError: (_error, _variables, rollbackState, context) => {
      if (!rollbackState) return;
      context.client.setQueryData(this.issuesQueryKey(), rollbackState.previousIssues);
    },
  }));

  openIssue(issue: MinimalIssue) {
    this.dialog.open(IssueDetailDialog, {
      data: {
        projectId: this.projectId(),
        workspaceId: this.workspaceId(),
        issue,
      },
      width: '70dvw',
      maxWidth: '96vw',
      height: '88vh',
      maxHeight: '920px',
      autoFocus: false,
    });
  }

  reorderIssues(event: CdkDragDrop<MinimalIssue[]>) {
    const { previousContainer, container, previousIndex, currentIndex, item } = event;
    if (previousContainer === container && previousIndex === currentIndex) return;
    const isTransferred = previousContainer !== container;

    if (!isTransferred) {
      moveItemInArray(container.data, previousIndex, currentIndex);
    } else {
      transferArrayItem(previousContainer.data, container.data, previousIndex, currentIndex);
    }

    const previousIssue = container.data[currentIndex - 1] ?? null;
    const nextIssue = container.data[currentIndex + 1] ?? null;
    const movedIssue = item.data;

    this.reorderIssueMutation.mutate({
      id: movedIssue.id,
      req: {
        projectId: this.projectId(),
        ...(isTransferred ? { statusId: this.status().id } : {}),
        order: generateLexicographicalOrder(
          this.getIssueOrderOrNull(previousIssue),
          this.getIssueOrderOrNull(nextIssue),
        ),
      },
    });
  }

  private getIssueOrder(issue: MinimalIssue) {
    return issue.order ?? '';
  }

  private getIssueOrderOrNull(issue: MinimalIssue | null) {
    const order = issue?.order?.trim();
    return order ? order : null;
  }
}
