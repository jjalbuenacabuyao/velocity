import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { ActivatedRoute } from '@angular/router';
import { IssueMutations } from '@core/mutations';
import { IssueQueries } from '@core/queries';
import { MinimalIssue } from '@core/types';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { DeleteIssueDialog } from './delete-issue-dialog/delete-issue-dialog';

@Component({
  selector: 'vel-issue-menu',
  imports: [MatButtonModule, MatDialogModule, MatIconModule, MatMenuModule],
  templateUrl: './issue-menu.html',
  styleUrl: './issue-menu.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IssueMenu {
  private readonly route = inject(ActivatedRoute);
  private readonly dialog = inject(MatDialog);
  private readonly issueMutations = inject(IssueMutations);
  private readonly issueQueries = inject(IssueQueries);

  readonly issueId = input.required<number>();
  readonly issueTitle = input('');

  private readonly projectId = Number(this.route.snapshot.paramMap.get('projectId'));
  private readonly issuesQueryKey = this.issueQueries.keys.byProjectId(this.projectId);
  protected readonly deleteMutation = injectMutation(() => ({
    ...this.issueMutations.delete(this.projectId),
    onMutate: (issueId, context) => {
      const previousIssues = context.client.getQueryData<MinimalIssue[]>(this.issuesQueryKey);

      context.client.setQueryData<MinimalIssue[]>(this.issuesQueryKey, (currentIssues = []) =>
        currentIssues.filter((issue) => issue.id !== issueId),
      );

      return { previousIssues };
    },
    onError: (_error, _variables, rollbackState, context) => {
      if (!rollbackState) return;
      context.client.setQueryData(this.issuesQueryKey, rollbackState.previousIssues);
    },
  }));

  protected confirmDelete() {
    const dialogRef = this.dialog.open(DeleteIssueDialog, {
      data: {
        issueTitle: this.issueTitle(),
      },
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean | undefined) => {
      if (!confirmed) return;

      this.deleteMutation.mutate(this.issueId());
    });
  }
}
