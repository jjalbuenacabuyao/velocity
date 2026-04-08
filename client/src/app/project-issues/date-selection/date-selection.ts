import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  model,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { provideNativeDateAdapter } from '@angular/material/core';
import { OverlayModule } from '@angular/cdk/overlay';
import { MatCardModule } from '@angular/material/card';
import { IssueMutations } from '@core/mutations';
import { IssueQueries } from '@core/queries';
import { MinimalIssue, UpdateIssueRequest } from '@core/types';
import { injectMutation } from '@tanstack/angular-query-experimental';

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
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DateSelection {
  private readonly issueMutations = inject(IssueMutations);
  private readonly issueQueries = inject(IssueQueries);

  readonly projectId = input.required<number>();
  readonly issueId = input.required<number>();
  readonly type = input.required<'start' | 'end'>();
  readonly startDate = input.required<string | undefined>();
  readonly endDate = input.required<string | undefined>();
  readonly showValue = input(false);

  readonly selectedDate = model<Date | undefined>(undefined);

  protected readonly isOverlayOpen = signal(false);

  private readonly issuesQueryKey = computed(() => this.issueQueries.keys.byProjectId(this.projectId()));
  protected readonly label = computed(() => (this.type() === 'start' ? 'Start date' : 'End date'));
  protected readonly icon = computed(() =>
    this.type() === 'start' ? 'calendar_add_on' : 'calendar_clock',
  );
  protected readonly displayValue = computed(() => {
    const isoDate = this.type() === 'start' ? this.startDate() : this.endDate();

    if (!isoDate) {
      return this.type() === 'start' ? 'No start date' : 'No end date';
    }

    return new Date(isoDate).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  });
  protected readonly tooltip = computed(() => `${this.label()}: ${this.displayValue()}`);

  private readonly mutation = injectMutation(() => ({
    ...this.issueMutations.update(this.projectId()),
    onMutate: ({ id, req }, context) => {
      const previousIssues = context.client.getQueryData<MinimalIssue[]>(this.issuesQueryKey());
      const field = this.type() === 'start' ? 'startDate' : 'endDate';

      context.client.setQueryData<MinimalIssue[]>(this.issuesQueryKey(), (currentIssues = []) =>
        currentIssues.map((issue) =>
          issue.id === id
            ? {
                ...issue,
                [field]: req[field] === undefined ? issue[field] : req[field],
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
  private readonly syncSelectedDate = effect(() => {
    const isoDate = this.type() === 'start' ? this.startDate() : this.endDate();
    const nextSelectedDate = isoDate ? new Date(isoDate) : undefined;
    const currentSelectedDate = this.selectedDate();

    if (
      currentSelectedDate?.getTime() === nextSelectedDate?.getTime() ||
      (!currentSelectedDate && !nextSelectedDate)
    ) {
      return;
    }

    this.selectedDate.set(nextSelectedDate);
  });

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
    const field = this.type() === 'start' ? 'startDate' : 'endDate';

    this.mutation.mutate({
      id: this.issueId(),
      req: {
        projectId: this.projectId(),
        [field]: date ? date.toISOString() : null,
      } as UpdateIssueRequest,
    });
    this.isOverlayOpen.set(false);
  }
}
