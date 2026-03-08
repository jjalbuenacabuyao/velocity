import { Component, computed, effect, inject, input } from '@angular/core';
import { MatMenuModule } from '@angular/material/menu';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { PriorityLevelStore } from '@core/store';
import { QueryKeys } from '../_store/query-keys';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { MinimalIssue } from '@core/types';
import { IssueRepo } from '@core/services';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'vel-priority-level-menu',
  imports: [MatMenuModule, MatButtonModule, MatIconModule, MatTooltipModule],
  templateUrl: './priority-level-menu.html',
  styleUrl: './priority-level-menu.scss',
})
export class PriorityLevelMenu {
  private readonly priorityLevelStore = inject(PriorityLevelStore);
  private readonly queryKeys = inject(QueryKeys);
  private readonly issueRepo = inject(IssueRepo);
  private readonly route = inject(ActivatedRoute);

  readonly issueId = input.required<number>();
  readonly priorityLevelId = input.required<number>();

  protected priorityLevel = computed(() =>
    this.priorityLevelStore.getPriorityLevelById(this.priorityLevelId()),
  );
  protected priorityLevelOptions = computed(() => this.priorityLevelStore.priorityLevels());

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
