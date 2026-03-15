import { Component, computed, inject, input } from '@angular/core';
import { MatMenuModule } from '@angular/material/menu';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { IssueRepo } from '@core/services';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { MinimalIssue, Status } from '@core/types';
import { ActivatedRoute } from '@angular/router';
import { QueryKeys } from '../_store/query-keys';

@Component({
  selector: 'vel-status-selection',
  imports: [MatMenuModule, MatButtonModule, MatIconModule, MatTooltipModule],
  templateUrl: './status-selection.html',
  styleUrl: './status-selection.scss',
})
export class StatusSelection {
  private readonly issueRepo = inject(IssueRepo);
  private readonly route = inject(ActivatedRoute);
  private readonly queryKeys = inject(QueryKeys);

  readonly issueId = input.required<number>();
  readonly statusId = input.required<number>();
  readonly statusOptions = input<Status[]>([]);

  protected status = computed(() =>
    this.statusOptions().find((statusOption) => statusOption.id === this.statusId()),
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
            statusId: newIssue.req.statusId,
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

  selectStatus(statusId: number) {
    if (!statusId) return;
    this.mutation.mutate({
      req: {
        projectId: this.projectId,
        statusId: statusId,
      },
    });
  }
}
