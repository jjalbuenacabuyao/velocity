import { ChangeDetectionStrategy, Component, effect, inject, input, model, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { provideNativeDateAdapter } from '@angular/material/core';
import { OverlayModule } from '@angular/cdk/overlay';
import { MatCardModule } from '@angular/material/card';
import { UpdateIssueRequest } from '@core/types';
import { ActivatedRoute } from '@angular/router';
import { Mutations } from '../_data/mutations';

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
  private readonly route = inject(ActivatedRoute);
  private readonly mutations = inject(Mutations);

  readonly issueId = input.required<number>();
  readonly type = input.required<'start' | 'end'>();
  readonly startDate = input.required<string | undefined>();
  readonly endDate = input.required<string | undefined>();

  selectedDate = model<Date | undefined>(undefined);

  protected isOverlayOpen = signal(false);

  private readonly projectId = Number(this.route.snapshot.paramMap.get('projectId'));

  private readonly mutation = this.mutations.dateMutation(this.issueId, this.type);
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
      req: {
        projectId: this.projectId,
        [field]: date ? date.toISOString() : null,
      } as UpdateIssueRequest,
    });
    this.isOverlayOpen.set(false);
  }
}
