import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideX } from '@ng-icons/lucide';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { IssueFilter, RANGE_VALUE_PREFIX } from '../../../types';
import { issueFilterFieldMeta, parseRangeToken } from '../../../utils';
import { injectIssueFilterOptions } from '../issue-filter-options';
import { IssueFilterValueSelect } from '../issue-filter-value-select/issue-filter-value-select';

@Component({
  selector: 'vel-issue-filter-chip',
  imports: [NgIcon, HlmPopoverImports, IssueFilterValueSelect],
  templateUrl: './issue-filter-chip.html',
  styleUrl: './issue-filter-chip.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IssueFilterChip {
  readonly filter = input.required<IssueFilter>();
  readonly filterChange = output<IssueFilter>();
  readonly remove = output<void>();

  protected readonly closeIcon = lucideX;
  protected readonly field = computed(() => this.filter().field);
  protected readonly meta = computed(() => issueFilterFieldMeta[this.field()]);
  protected readonly operatorLabel = computed(() =>
    this.filter().operator === 'is' ? 'is' : 'is not',
  );

  private readonly filterOptions = injectIssueFilterOptions(this.field);

  // Holds in-progress selections so deselecting the last value doesn't
  // drop the chip until the popover closes.
  protected readonly selectedValues = linkedSignal(() => this.filter().values);

  protected readonly valueSummary = computed(() => {
    const values = this.selectedValues();
    if (values.length !== 1) {
      return `${values.length} ${this.meta().pluralLabel}`;
    }

    const value = values[0];
    if (value.startsWith(RANGE_VALUE_PREFIX)) {
      const range = parseRangeToken(value);
      return range
        ? `${range.from.toFormat('LLL d')} – ${range.to.toFormat('LLL d')}`
        : '…';
    }

    const option = this.filterOptions
      .options()
      .find((candidate) => candidate.id === value);
    return option?.label ?? '…';
  });

  protected toggleOperator() {
    const filter = this.filter();
    this.filterChange.emit({
      ...filter,
      operator: filter.operator === 'is' ? 'isNot' : 'is',
    });
  }

  protected updateValues(values: string[]) {
    this.selectedValues.set(values);
    if (values.length > 0) {
      this.filterChange.emit({ ...this.filter(), values });
    }
  }

  protected commitOnClose() {
    if (this.selectedValues().length === 0) {
      this.remove.emit();
    }
  }
}
