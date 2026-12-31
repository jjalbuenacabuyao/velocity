import { Component, computed, input, model, signal } from '@angular/core';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmSelectImports } from '@spartan-ng/helm/select';
import { HlmToggleGroupImports } from '@spartan-ng/helm/toggle-group';
import { ScrumRepeat } from '@_shared/types';
import { DateSelection } from '@_shared/ui-widgets/date-selection/date-selection';
import {
  EVERY_WEEKDAY,
  MOST_WEEKS,
  sameWeekdays,
  weekdayName,
  weekdayOf,
} from '../task-repeat';

type Choice = 'never' | 'weekdays' | 'weekly' | 'custom';

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7].map((value) => ({
  value,
  name: weekdayName(value),
  letter: weekdayName(value)[0],
}));

/** How often a task repeats, from a day on. */
@Component({
  selector: 'vel-repeat-selection',
  imports: [
    DateSelection,
    HlmInputImports,
    HlmSelectImports,
    HlmToggleGroupImports,
  ],
  templateUrl: './repeat-selection.html',
  host: { class: 'grid gap-2' },
})
export class RepeatSelection {
  readonly day = input.required<string>();
  readonly value = model<ScrumRepeat | null>(null);

  protected readonly choices: Choice[] = [
    'never',
    'weekdays',
    'weekly',
    'custom',
  ];
  protected readonly weekdays = WEEKDAYS;
  protected readonly mostWeeks = MOST_WEEKS;

  // Until its days are changed, a custom repeat can be the same as another choice.
  private readonly isCustom = signal(false);

  protected readonly choice = computed<Choice>(() => {
    const repeat = this.value();
    if (!repeat) return 'never';
    if (this.isCustom() || repeat.weeks > 1) return 'custom';
    if (sameWeekdays(repeat.weekdays, EVERY_WEEKDAY)) return 'weekdays';

    return sameWeekdays(repeat.weekdays, [weekdayOf(this.day())])
      ? 'weekly'
      : 'custom';
  });

  protected readonly label = computed(() => {
    const labels: Record<Choice, string> = {
      never: 'Doesn’t repeat',
      weekdays: 'Every weekday (Mon to Fri)',
      weekly: `Weekly on ${weekdayName(weekdayOf(this.day()))}`,
      custom: 'Custom',
    };

    return (choice: Choice) => labels[choice];
  });

  protected choose(choice: Choice | null | undefined) {
    if (!choice) return;

    this.isCustom.set(choice === 'custom');
    if (choice === 'never') {
      this.value.set(null);
      return;
    }

    const repeat = this.value();
    const today = [weekdayOf(this.day())];
    this.value.set({
      weekdays:
        choice === 'weekdays'
          ? EVERY_WEEKDAY
          : choice === 'custom'
            ? (repeat?.weekdays ?? today)
            : today,
      weeks: 1,
      endsOn: repeat?.endsOn ?? null,
    });
  }

  protected setWeekdays(value: unknown) {
    const weekdays = value as number[];
    if (weekdays.length > 0) {
      this.change({ weekdays: [...weekdays].sort((a, b) => a - b) });
    }
  }

  protected setWeeks(field: HTMLInputElement) {
    const weeks = Math.min(
      Math.max(Math.round(field.valueAsNumber) || 1, 1),
      MOST_WEEKS,
    );

    field.value = String(weeks);
    this.change({ weeks });
  }

  protected change(fields: Partial<ScrumRepeat>) {
    this.value.update((repeat) => repeat && { ...repeat, ...fields });
  }
}
