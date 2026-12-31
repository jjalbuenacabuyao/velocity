import { Component, computed, input } from '@angular/core';
import { DayHeaderInfo } from '@fullcalendar/angular';

/** A day's number in a circle under its weekday, for views of days or a week. */
@Component({
  selector: 'vel-calendar-day-header',
  template: `
    @if (isPlain()) {
      {{ info().text }}
    } @else {
      <span class="flex flex-col items-center gap-0.5">
        <span class="text-[0.6875rem]/4 tracking-wider uppercase">{{
          info().weekdayText
        }}</span>
        <span
          class="flex size-9 items-center justify-center rounded-full text-xl font-normal md:size-11.5 md:text-[1.625rem]"
          [class]="
            info().isToday
              ? 'bg-primary text-primary-foreground dark:bg-neutral-600 dark:text-white'
              : 'text-foreground'
          "
          >{{ info().dayNumberText }}</span
        >
      </span>
    }
  `,
})
export class CalendarDayHeader {
  readonly info = input.required<DayHeaderInfo>();

  // A month's headers have no dates, and a day's own list is titled in words.
  protected readonly isPlain = computed(
    () => this.info().inPopover || this.info().view.type === 'dayGridMonth',
  );
}
