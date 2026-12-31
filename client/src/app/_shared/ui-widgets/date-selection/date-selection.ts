import {
  Component,
  computed,
  input,
  linkedSignal,
  model,
  output,
} from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';
import { NgIcon } from '@ng-icons/core';
import {
  lucideCalendar,
  lucideCalendarOff,
  lucideCalendarPlus,
  lucideCalendarX,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import {
  HlmDatePickerImports,
  provideHlmDatePickerConfig,
} from '@spartan-ng/helm/date-picker';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmLabel } from '@spartan-ng/helm/label';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { DateTime } from 'luxon';

type IconType = 'calendar' | 'calendarPlus' | 'calendarX';

import { nextControlId } from '@_shared/utils/control-id';
import {
  compactDate,
  shortDate,
  shortDateWithWeekday,
} from '@_shared/utils/short-date';

@Component({
  selector: 'vel-date-selection',
  imports: [
    HlmDatePickerImports,
    HlmButtonImports,
    HlmFieldImports,
    HlmLabel,
    NgIcon,
    HlmTooltipImports,
  ],
  templateUrl: './date-selection.html',
  styleUrl: './date-selection.css',
  providers: [provideHlmDatePickerConfig({ formatDate: shortDate })],
})
export class DateSelection implements FormValueControl<string | null> {
  protected readonly controlId = nextControlId('date');

  readonly label = input.required<string>();
  readonly date = input<string | null | undefined>(undefined);
  readonly iconType = input<IconType>('calendar');
  readonly minDate = input<string | null | undefined>();
  readonly maxDate = input<string | null | undefined>();
  readonly iconOnly = input(false);
  readonly tooltipMessage = input('');
  readonly align = input<'start' | 'end'>('end');
  readonly placeholder = input('');
  readonly plain = input(false);
  readonly overdue = input(false);
  readonly block = input(false);
  /** Every date is short, and as wide as the longest one, "May ’28". */
  readonly fixedWidth = input(false);
  readonly showWeekday = input(false);
  readonly clearable = input(true);

  protected readonly calendarIcon = lucideCalendar;
  protected readonly calendarPlusIcon = lucideCalendarPlus;
  protected readonly calendarXIcon = lucideCalendarX;
  protected readonly clearIcon = lucideCalendarOff;

  readonly value = model<string | null>(null);
  readonly dateChanged = output<string | null>();

  private readonly dateValue = computed(() => {
    const date = this.date();
    const value = this.value();

    return date !== undefined ? date : value;
  });

  readonly selectedDate = linkedSignal(() => this.createDate(this.dateValue()));
  readonly minBoundary = computed(() => this.createDate(this.minDate()));
  readonly maxBoundary = computed(() => this.createDate(this.maxDate()));

  protected readonly hasFixedWidth = computed(
    () => this.fixedWidth() && !!this.selectedDate(),
  );

  protected readonly formatDate = computed(() => {
    if (this.fixedWidth()) return compactDate;
    return this.showWeekday() ? shortDateWithWeekday : shortDate;
  });

  readonly tooltipText = computed(() => {
    const date = this.selectedDate();
    return date ? `${this.label()}: ${shortDate(date)}` : this.tooltipMessage();
  });

  readonly icon = computed(() => {
    const iconType = this.iconType();

    switch (iconType) {
      case 'calendarPlus':
        return this.calendarPlusIcon;
      case 'calendarX':
        return this.calendarXIcon;
      default:
        return this.calendarIcon;
    }
  });

  selectDate(date: Date | null | undefined) {
    // Clicking the day that is chosen already clears it.
    if (!date && !this.clearable()) {
      this.selectedDate.update((selected) => selected && new Date(selected));
      return;
    }

    const selectedDate = date ?? undefined;
    const selectedDateValue = selectedDate
      ? DateTime.fromJSDate(selectedDate).toISODate()
      : null;

    this.selectedDate.set(selectedDate);
    this.value.set(selectedDateValue);
    this.dateChanged.emit(selectedDateValue);
  }

  clearDate() {
    if (!this.selectedDate()) return;

    this.selectedDate.set(undefined);
    this.value.set(null);
    this.dateChanged.emit(null);
  }

  createDate(date: string | Date | null | undefined) {
    if (!date) return undefined;
    if (date instanceof Date) return date;
    // Not `new Date(date)`, which takes a date without a time as UTC.
    return DateTime.fromISO(date).toJSDate();
  }
}
