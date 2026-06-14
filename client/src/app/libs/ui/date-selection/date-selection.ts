import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';
import { NgIcon } from '@ng-icons/core';
import { lucideCalendar, lucideCalendarPlus, lucideCalendarX } from '@ng-icons/lucide';
import { HlmDatePickerImports, provideHlmDatePickerConfig } from '@spartan-ng/helm/date-picker';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmLabel } from '@spartan-ng/helm/label';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { DateTime } from 'luxon';

type IconType = 'calendar' | 'calendarPlus' | 'calendarX';

@Component({
  selector: 'vel-date-selection',
  imports: [HlmDatePickerImports, HlmFieldImports, HlmLabel, NgIcon, HlmTooltipImports],
  templateUrl: './date-selection.html',
  styleUrl: './date-selection.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    provideHlmDatePickerConfig({
      formatDate: (date: Date) => DateTime.fromJSDate(date).toFormat('MM/dd/yyyy'),
    }),
  ],
})
export class DateSelection implements FormValueControl<string | null> {
  readonly label = input.required<string>();
  readonly iconType = input<IconType>('calendar');
  readonly minDate = input<string | null | undefined>();
  readonly maxDate = input<string | null | undefined>();
  readonly iconOnly = input(false);
  readonly tooltipMessage = input('')

  protected readonly calendarIcon = lucideCalendar;
  protected readonly calendarPlusIcon = lucideCalendarPlus;
  protected readonly calendarXIcon = lucideCalendarX;

  readonly selectedDate = signal<string | undefined>(undefined);
  readonly value = model<string | null>(null); // for signal form
  readonly dateChanged = output<string | null>();

  private emitDate = effect(() => {
    const selectedDate = this.selectedDate() ?? null;
    this.value.update(() => selectedDate);
    this.dateChanged.emit(selectedDate);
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

  createDate(date: string | null | undefined) {
    if (!date) return undefined;
    return new Date(date);
  }
}
