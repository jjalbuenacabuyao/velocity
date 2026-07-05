import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  model,
  signal,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideListFilter, lucidePlus } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import {
  IssueFilter,
  IssueFilterField,
  ISSUE_FILTER_FIELDS,
} from '../../types';
import { issueFilterFieldMeta } from '../../utils';
import { IssueFilterChip } from './issue-filter-chip/issue-filter-chip';
import { IssueFilterValueSelect } from './issue-filter-value-select/issue-filter-value-select';

@Component({
  selector: 'vel-issue-filter-bar',
  imports: [
    NgIcon,
    HlmButtonImports,
    HlmPopoverImports,
    IssueFilterChip,
    IssueFilterValueSelect,
  ],
  templateUrl: './issue-filter-bar.html',
  styleUrl: './issue-filter-bar.css',
  viewProviders: [provideIcons({ lucideListFilter, lucidePlus })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IssueFilterBar {
  readonly filters = model<IssueFilter[]>([]);
  readonly fields = input<readonly IssueFilterField[]>(ISSUE_FILTER_FIELDS);

  protected readonly fieldMeta = issueFilterFieldMeta;
  protected readonly pendingField = signal<IssueFilterField | null>(null);
  protected readonly pendingValues = signal<string[]>([]);

  protected readonly availableFields = computed(() => {
    const usedFields = new Set(this.filters().map((filter) => filter.field));
    return this.fields().filter((field) => !usedFields.has(field));
  });

  protected commitPendingFilter() {
    const field = this.pendingField();
    const values = this.pendingValues();

    if (field && values.length > 0) {
      this.filters.update((filters) => [
        ...filters,
        { field, operator: 'is', values },
      ]);
    }

    this.pendingField.set(null);
    this.pendingValues.set([]);
  }

  protected updateFilter(index: number, filter: IssueFilter) {
    this.filters.update((filters) =>
      filters.map((current, currentIndex) =>
        currentIndex === index ? filter : current,
      ),
    );
  }

  protected removeFilter(index: number) {
    this.filters.update((filters) =>
      filters.filter((_, currentIndex) => currentIndex !== index),
    );
  }
}
