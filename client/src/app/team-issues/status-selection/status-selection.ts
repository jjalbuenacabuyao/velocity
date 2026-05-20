import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatMenuModule } from '@angular/material/menu';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { IssueMutations } from '@core/mutations';
import { IssueQueries, StatusQueries } from '@core/queries';
import { MinimalIssue, UpdateIssueRequest } from '@core/types';
import { injectMutation, injectQuery } from '@tanstack/angular-query-experimental';

@Component({
  selector: 'vel-status-selection',
  imports: [MatMenuModule, MatButtonModule, MatIconModule, MatTooltipModule],
  templateUrl: './status-selection.html',
  styleUrl: './status-selection.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusSelection {
  private readonly issueMutations = inject(IssueMutations);
  private readonly issueQueries = inject(IssueQueries);
  private readonly statusQueries = inject(StatusQueries);

  readonly teamId = input.required<number>();
  readonly workspaceId = input.required<number>();
  readonly issueId = input.required<number>();
  readonly statusId = input.required<number>();
  readonly showValue = input(false);

  private readonly issuesQueryKey = computed(() =>
    this.issueQueries.keys.byTeamId(this.teamId()),
  );
  private readonly statusQuery = injectQuery(() =>
    this.statusQueries.byWorkspaceId(this.workspaceId()),
  );
  protected readonly statusOptions = computed(() => this.statusQuery.data() ?? []);
  protected readonly status = computed(() =>
    this.statusOptions().find((statusOption) => statusOption.id === this.statusId()),
  );
  protected readonly icon = computed(() => {
    const currentStatus = this.status();
    switch (currentStatus?.title.toLocaleLowerCase()) {
      case 'to do':
        return 'circle';
      case 'in progress':
        return 'clock_loader_40';
      case 'done':
        return 'check_circle';
      default:
        return 'circle';
    }
  });

  private readonly mutation = injectMutation(() => ({
    ...this.issueMutations.update(this.teamId()),
    onMutate: ({ id, req }, context) => {
      const previousIssues = context.client.getQueryData<MinimalIssue[]>(this.issuesQueryKey());

      context.client.setQueryData<MinimalIssue[]>(this.issuesQueryKey(), (currentIssues = []) =>
        currentIssues.map((issue) =>
          issue.id === id
            ? {
                ...issue,
                statusId: req.statusId ?? issue.statusId,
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

  selectStatus(statusId: number) {
    if (!statusId) return;
    this.mutation.mutate({
      id: this.issueId(),
      req: {
        teamId: this.teamId(),
        statusId,
      } as UpdateIssueRequest,
    });
  }
}
