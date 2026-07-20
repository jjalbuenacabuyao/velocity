import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  model,
  signal,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideCheck } from '@ng-icons/lucide';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import {
  HlmDateRangePicker,
  provideHlmDateRangePickerConfig,
} from '@spartan-ng/helm/date-picker';
import { DateTime } from 'luxon';
import { IssueFilterField, RANGE_VALUE_PREFIX } from '../../../types';
import { buildRangeToken, parseRangeToken } from '../../../utils';
import { injectIssueFilterOptions } from '../issue-filter-options';

@Component({
  selector: 'vel-issue-filter-value-select',
  imports: [
    NgIcon,
    HlmInputGroupImports,
    HlmSkeletonImports,
    HlmDateRangePicker,
  ],
  providers: [
    provideHlmDateRangePickerConfig<Date>({
      formatDates: ([from, to]) =>
        [from, to]
          .map((date) =>
            date ? DateTime.fromJSDate(date).toFormat('MM/dd/yyyy') : '',
          )
          .join(' – '),
    }),
  ],
  templateUrl: './issue-filter-value-select.html',
  styleUrl: './issue-filter-value-select.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IssueFilterValueSelect {
  readonly field = input.required<IssueFilterField>();
  readonly values = model<string[]>([]);

  protected readonly checkIcon = lucideCheck;
  protected readonly search = signal('');

  private readonly filterOptions = injectIssueFilterOptions(this.field);
  protected readonly isPending = this.filterOptions.isPending;

  // Start/due date fields also offer an exact custom range alongside the presets.
  protected readonly supportsRange = computed(
    () => this.field() === 'startDate' || this.field() === 'dueDate',
  );

  // The currently selected custom range (if any) as JS dates for the picker.
  protected readonly rangeDate = computed<[Date, Date] | undefined>(() => {
    const token = this.values().find((value) =>
      value.startsWith(RANGE_VALUE_PREFIX),
    );
    if (!token) return undefined;

    const range = parseRangeToken(token);
    if (!range) return undefined;

    return [range.from.toJSDate(), range.to.toJSDate()];
  });

  protected readonly visibleOptions = computed(() => {
    const options = this.filterOptions.options();
    const searchTerm = this.search().trim().toLowerCase();
    if (searchTerm === '') return options;

    return options.filter((option) =>
      option.label.toLowerCase().includes(searchTerm),
    );
  });

  protected isSelected(id: string) {
    return this.values().includes(id);
  }

  protected toggle(id: string) {
    this.values.update((values) =>
      values.includes(id)
        ? values.filter((value) => value !== id)
        : [...values, id],
    );
  }

  protected applyRange(range: [Date, Date] | null) {
    const withoutRange = this.values().filter(
      (value) => !value.startsWith(RANGE_VALUE_PREFIX),
    );

    if (!range) {
      this.values.set(withoutRange);
      return;
    }

    const [from, to] = range;
    const fromIso = DateTime.fromJSDate(from).toISODate();
    const toIso = DateTime.fromJSDate(to).toISODate();
    if (!fromIso || !toIso) {
      this.values.set(withoutRange);
      return;
    }

    this.values.set([...withoutRange, buildRangeToken(fromIso, toIso)]);
  }

  protected updateSearch(event: Event) {
    this.search.set((event.target as HTMLInputElement).value);
  }
}
