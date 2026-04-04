import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatMenuModule } from '@angular/material/menu';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { IssueMutations } from '@core/mutations';
import { IssueQueries } from '@core/queries';
import { StatusRepo } from '@core/services';
import { MinimalIssue, Status, UpdateIssueRequest } from '@core/types';
import { ActivatedRoute } from '@angular/router';
import { injectMutation, injectQuery } from '@tanstack/angular-query-experimental';

@Component({
  selector: 'vel-status-selection',
  imports: [MatMenuModule, MatButtonModule, MatIconModule, MatTooltipModule],
  templateUrl: './status-selection.html',
  styleUrl: './status-selection.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusSelection {
  private readonly route = inject(ActivatedRoute);
  private readonly issueMutations = inject(IssueMutations);
  private readonly issueQueries = inject(IssueQueries);
  private readonly statusRepo = inject(StatusRepo);

  readonly issueId = input.required<number>();
  readonly statusId = input.required<number>();

  private readonly projectId = Number(this.route.snapshot.paramMap.get('projectId'));
  private readonly issuesQueryKey = this.issueQueries.keys.byProjectId(this.projectId);
  private readonly staleTime = 5 * 60 * 1000;
  private readonly statusQuery = injectQuery(() => ({
    queryKey: ['statuses', this.projectId],
    queryFn: () => this.statusRepo.getStatusesByProjectId(this.projectId),
    staleTime: this.staleTime,
  }));
  protected readonly statusOptions = computed(() => this.statusQuery.data() ?? []);
  protected readonly status = computed(() =>
    this.statusOptions().find((statusOption) => statusOption.id === this.statusId()),
  );

  private readonly mutation = injectMutation(() => ({
    ...this.issueMutations.update(this.projectId),
    onMutate: ({ id, req }, context) => {
      const previousIssues = context.client.getQueryData<MinimalIssue[]>(this.issuesQueryKey);

      context.client.setQueryData<MinimalIssue[]>(this.issuesQueryKey, (currentIssues = []) =>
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
      context.client.setQueryData(this.issuesQueryKey, rollbackState.previousIssues);
    },
  }));

  selectStatus(statusId: number) {
    if (!statusId) return;
    this.mutation.mutate({
      id: this.issueId(),
      req: {
        projectId: this.projectId,
        statusId,
      } as UpdateIssueRequest,
    });
  }
}
