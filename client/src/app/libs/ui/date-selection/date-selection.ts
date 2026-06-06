import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideCalendar, lucideCalendarPlus, lucideCalendarX } from '@ng-icons/lucide';
import { HlmDatePickerImports, provideHlmDatePickerConfig } from '@spartan-ng/helm/date-picker';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmLabel } from "@spartan-ng/helm/label";
import { DateTime } from 'luxon';

type IconType = 'calendar' | 'calendarPlus' | 'calendarX';

@Component({
  selector: 'vel-date-selection',
  imports: [HlmDatePickerImports, HlmFieldImports, HlmLabel, NgIcon],
  templateUrl: './date-selection.html',
  styleUrl: './date-selection.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    provideHlmDatePickerConfig({
      formatDate: (date: Date) => DateTime.fromJSDate(date).toFormat('MM/dd/yyyy')
    })
  ]
})
export class DateSelection {
  readonly label = input.required<string>();
  readonly iconType = input<IconType>('calendar');

  protected readonly calendarIcon = lucideCalendar;
  protected readonly calendarPlusIcon = lucideCalendarPlus;
  protected readonly calendarXIcon = lucideCalendarX;

  readonly icon = computed(() => {
    const iconType = this.iconType();

    switch(iconType) {
      case 'calendarPlus':
        return this.calendarPlusIcon;
      case 'calendarX':
        return this.calendarXIcon;
      default:
        return this.calendarIcon;
    }
  })
}
