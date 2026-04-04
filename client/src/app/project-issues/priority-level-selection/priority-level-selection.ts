import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatMenuModule } from '@angular/material/menu';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { IssueMutations } from '@core/mutations';
import { IssueQueries } from '@core/queries';
import { PriorityLevelRepo } from '@core/services';
import { MinimalIssue, PriorityLevel, UpdateIssueRequest } from '@core/types';
import { ActivatedRoute } from '@angular/router';
import { injectMutation, injectQuery } from '@tanstack/angular-query-experimental';

@Component({
  selector: 'vel-priority-level-selection',
  imports: [MatMenuModule, MatButtonModule, MatIconModule, MatTooltipModule],
  templateUrl: './priority-level-selection.html',
  styleUrl: './priority-level-selection.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PriorityLevelSelection {
  private readonly route = inject(ActivatedRoute);
  private readonly issueMutations = inject(IssueMutations);
  private readonly issueQueries = inject(IssueQueries);
  private readonly priorityLevelRepo = inject(PriorityLevelRepo);

  readonly issueId = input.required<number>();
  readonly priorityLevelId = input.required<number>();

  private readonly projectId = Number(this.route.snapshot.paramMap.get('projectId'));
  private readonly issuesQueryKey = this.issueQueries.keys.byProjectId(this.projectId);
  private readonly staleTime = 5 * 60 * 1000;
  private readonly priorityLevelsQuery = injectQuery(() => ({
    queryKey: ['priority-levels', this.projectId],
    queryFn: () => this.priorityLevelRepo.getPriorityLevelsByProjectId(this.projectId),
    staleTime: this.staleTime,
  }));
  protected readonly priorityLevelOptions = computed(() => this.priorityLevelsQuery.data() ?? []);
  protected readonly priorityLevel = computed(() =>
    this.priorityLevelOptions().find(
      (priorityLevelOption) => priorityLevelOption.id === this.priorityLevelId(),
    ),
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
                priorityLevelId: req.priorityLevelId ?? issue.priorityLevelId,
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

  selectPriorityLevel(priorityLevelId: number) {
    if (!priorityLevelId) return;
    this.mutation.mutate({
      id: this.issueId(),
      req: {
        projectId: this.projectId,
        priorityLevelId,
      } as UpdateIssueRequest,
    });
  }
}
