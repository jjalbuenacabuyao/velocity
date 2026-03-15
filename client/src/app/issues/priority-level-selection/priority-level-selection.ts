import { Component, computed, inject, input } from '@angular/core';
import { MatMenuModule } from '@angular/material/menu';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { QueryKeys } from '../_store/query-keys';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { MinimalIssue, PriorityLevel } from '@core/types';
import { IssueRepo } from '@core/services';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'vel-priority-level-selection',
  imports: [MatMenuModule, MatButtonModule, MatIconModule, MatTooltipModule],
  templateUrl: './priority-level-selection.html',
  styleUrl: './priority-level-selection.scss',
})
export class PriorityLevelSelection {
  private readonly queryKeys = inject(QueryKeys);
  private readonly issueRepo = inject(IssueRepo);
  private readonly route = inject(ActivatedRoute);

  readonly issueId = input.required<number>();
  readonly priorityLevelId = input.required<number>();
  readonly priorityLevelOptions = input<PriorityLevel[]>([]);

  protected priorityLevel = computed(() =>
    this.priorityLevelOptions().find((priorityLevelOption) => priorityLevelOption.id === this.priorityLevelId()),
  );

  private readonly projectId = Number(this.route.snapshot.paramMap.get('projectId'));

  private readonly queryKey = this.queryKeys.issuesQueryKey();
  private mutation = injectMutation(() => ({
    mutationFn: ({ req }: { req: Partial<MinimalIssue> }) =>
      this.issueRepo.updateIssue(this.issueId(), req),
    onMutate: async (newIssue, context) => {
      const prevIssues = context.client.getQueryData<MinimalIssue[]>(this.queryKey);

      const updatedIssues = prevIssues?.map((i) => {
        if (i.id === this.issueId()) {
          return {
            ...i,
            priorityLevelId: newIssue.req.priorityLevelId,
          };
        } else {
          return i;
        }
      });

      context.client.setQueryData(this.queryKey, updatedIssues);

      return prevIssues;
    },
    onSettled: (newTodo, error, variables, onMutateResult, context) => {
      context.client.invalidateQueries({ queryKey: this.queryKey });
    },
  }));

  selectPriorityLevel(priorityLevelId: number) {
    if (!priorityLevelId) return;
    this.mutation.mutate({
      req: {
        projectId: this.projectId,
        priorityLevelId: priorityLevelId,
      },
    });
  }
}
