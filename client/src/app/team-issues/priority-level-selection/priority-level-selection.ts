import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatMenuModule } from '@angular/material/menu';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { IssueMutations } from '@core/mutations';
import { IssueQueries, PriorityLevelQueries } from '@core/queries';
import { MinimalIssue, UpdateIssueRequest } from '@core/types';
import { injectMutation, injectQuery } from '@tanstack/angular-query-experimental';

@Component({
  selector: 'vel-priority-level-selection',
  imports: [MatMenuModule, MatButtonModule, MatIconModule, MatTooltipModule],
  templateUrl: './priority-level-selection.html',
  styleUrl: './priority-level-selection.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PriorityLevelSelection {
  private readonly issueMutations = inject(IssueMutations);
  private readonly issueQueries = inject(IssueQueries);
  private readonly priorityLevelQueries = inject(PriorityLevelQueries);

  readonly teamId = input.required<number>();
  readonly workspaceId = input.required<number>();
  readonly issueId = input.required<number>();
  readonly priorityLevelId = input.required<number>();
  readonly showValue = input(false);

  private readonly issuesQueryKey = computed(() =>
    this.issueQueries.keys.byTeamId(this.teamId()),
  );
  private readonly priorityLevelsQuery = injectQuery(() =>
    this.priorityLevelQueries.byWorkspaceId(this.workspaceId()),
  );
  protected readonly priorityLevelOptions = computed(() => this.priorityLevelsQuery.data() ?? []);
  protected readonly priorityLevel = computed(() =>
    this.priorityLevelOptions().find(
      (priorityLevelOption) => priorityLevelOption.id === this.priorityLevelId(),
    ),
  );
  protected readonly icon = computed(() => {
    const currentPriorityLevel = this.priorityLevel();
    if (currentPriorityLevel?.icon) return currentPriorityLevel.icon;

    switch (currentPriorityLevel?.title.toLowerCase()) {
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
                priorityLevelId: req.priorityLevelId ?? issue.priorityLevelId,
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

  selectPriorityLevel(priorityLevelId: number) {
    if (!priorityLevelId) return;
    this.mutation.mutate({
      id: this.issueId(),
      req: {
        teamId: this.teamId(),
        priorityLevelId,
      } as UpdateIssueRequest,
    });
  }
}
