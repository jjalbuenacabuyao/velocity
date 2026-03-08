import { Component, inject, input, linkedSignal, model, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { provideNativeDateAdapter } from '@angular/material/core';
import { OverlayModule } from '@angular/cdk/overlay';
import { MatCardModule } from '@angular/material/card';
import { QueryKeys } from '../_store/query-keys';
import { IssueRepo } from '@core/services';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { MinimalIssue } from '@core/types';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'vel-date-selection',
  imports: [
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    MatDatepickerModule,
    OverlayModule,
    MatCardModule,
  ],
  templateUrl: './date-selection.html',
  styleUrl: './date-selection.scss',
  providers: [provideNativeDateAdapter()],
})
export class DateSelection {
  private readonly queryKeys = inject(QueryKeys);
  private readonly issueRepo = inject(IssueRepo);
  private readonly route = inject(ActivatedRoute);

  readonly issueId = input.required<number>();
  readonly type = input.required<'start' | 'end'>();
  readonly startDate = input.required<string | undefined>();
  readonly endDate = input.required<string | undefined>();

  selectedDate = model<Date | undefined>(undefined);

  protected isOverlayOpen = signal(false);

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
            [this.type() === 'start' ? 'startDate' : 'endDate']:
              newIssue.req[this.type() === 'start' ? 'startDate' : 'endDate'],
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

  ngOnInit() {
    this.selectedDate.set(
      this.type() === 'start'
        ? this.startDate()
          ? new Date(this.startDate()!)
          : undefined
        : this.endDate()
          ? new Date(this.endDate()!)
          : undefined,
    );
  }

  getMinDate() {
    if (this.type() === 'end' && this.startDate()) {
      return new Date(this.startDate()!);
    }
    return undefined;
  }

  getMaxDate() {
    if (this.type() === 'start' && this.endDate()) {
      return new Date(this.endDate()!);
    }
    return undefined;
  }

  selectDate(date: Date | undefined) {
    this.mutation.mutate({
      req: {
        projectId: this.projectId,
        [this.type() === 'start' ? 'startDate' : 'endDate']: date ? date.toISOString() : null,
      },
    });
    this.isOverlayOpen.set(false);
  }
}
