import {
  Component,
  computed,
  inject,
  input,
  model,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';
import {
  DateAdapter,
  MAT_DATE_FORMATS,
  MatDateFormats,
  MAT_NATIVE_DATE_FORMATS,
} from '@angular/material/core';
import {
  MatTimepicker,
  MatTimepickerInput,
  MatTimepickerOption,
} from '@angular/material/timepicker';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideClock } from '@ng-icons/lucide';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { BreakpointService } from '@_shared/utils';
import { TimeAdapter } from './time-adapter';

const STEP = 15;
const DAY = 24 * 60;
const TIME_FORMAT = { hour: '2-digit', minute: '2-digit' };

const FORMATS: MatDateFormats = {
  parse: MAT_NATIVE_DATE_FORMATS.parse,
  display: {
    ...MAT_NATIVE_DATE_FORMATS.display,
    timeInput: TIME_FORMAT,
    timeOptionLabel: TIME_FORMAT,
  },
};

// The timepicker works with dates. Which day is the same for all of them, one
// on which no clock changes.
function atMinute(minute: number): Date {
  return new Date(2000, 0, 1, 0, minute);
}

function minuteOf(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);

  return hours * 60 + minutes;
}

/** A time of day, as HH:mm. */
@Component({
  selector: 'vel-time-selection',
  imports: [HlmInputImports, MatTimepicker, MatTimepickerInput, NgIcon],
  templateUrl: './time-selection.html',
  styleUrl: './time-selection.css',
  // The list opens outside this component's template.
  encapsulation: ViewEncapsulation.None,
  providers: [
    { provide: DateAdapter, useClass: TimeAdapter },
    { provide: MAT_DATE_FORMATS, useValue: FORMATS },
  ],
  viewProviders: [provideIcons({ lucideClock })],
  host: { class: 'relative block' },
})
export class TimeSelection implements FormValueControl<string> {
  readonly label = input.required<string>();
  /** A time that the list starts after, going on past midnight. */
  readonly after = input<string | null>(null);

  readonly value = model('');
  /** Escape was pressed while the list was closed. */
  readonly escaped = output<void>();

  private readonly dateAdapter = inject<DateAdapter<Date>>(DateAdapter);
  protected readonly isMobile = inject(BreakpointService).isMobile;

  protected readonly time = computed(() => {
    const value = this.value();

    return value ? atMinute(minuteOf(value)) : null;
  });

  protected readonly options = computed<MatTimepickerOption<Date>[]>(() => {
    const after = this.after();
    const first = after ? minuteOf(after) + STEP : 0;
    const count = DAY / STEP - (after ? 1 : 0);

    return Array.from({ length: count }, (_, index) => {
      const value = atMinute((first + index * STEP) % DAY);

      return { value, label: this.dateAdapter.format(value, TIME_FORMAT) };
    });
  });

  protected choose(time: Date | null) {
    if (!time || !this.dateAdapter.isValid(time)) return;

    this.value.set(
      [time.getHours(), time.getMinutes()]
        .map((part) => String(part).padStart(2, '0'))
        .join(':'),
    );
  }

  /** Puts the time back in place of what couldn't be read. */
  protected restore(input: MatTimepickerInput<Date>) {
    const typed = input.value();
    if (!typed || !this.dateAdapter.isValid(typed))
      input.value.set(this.time());
  }

  // The timepicker takes Escape for itself, to clear the field.
  protected leave(event: Event, input: MatTimepickerInput<Date>) {
    if (!event.defaultPrevented) return;

    this.restore(input);
    this.escaped.emit();
  }
}
