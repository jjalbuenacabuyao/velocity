import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  model,
  signal,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideChevronLeft,
  lucideListFilter,
  lucidePlus,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import {
  IssueFilter,
  IssueFilterField,
  ISSUE_FILTER_FIELDS,
} from '../../../types';
import { issueFilterFieldMeta } from '../../../utils';
import { IssueFilterValueSelect } from '../issue-filter-value-select/issue-filter-value-select';

@Component({
  selector: 'vel-issue-filter-add-button',
  imports: [
    NgIcon,
    HlmButtonImports,
    HlmPopoverImports,
    IssueFilterValueSelect,
  ],
  templateUrl: './issue-filter-add-button.html',
  styleUrl: './issue-filter-add-button.css',
  viewProviders: [
    provideIcons({ lucideChevronLeft, lucideListFilter, lucidePlus }),
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IssueFilterAddButton {
  readonly filters = model<IssueFilter[]>([]);
  readonly fields = input<readonly IssueFilterField[]>(ISSUE_FILTER_FIELDS);
  readonly appearance = input<'filter' | 'plus'>('filter');

  protected readonly fieldMeta = issueFilterFieldMeta;
  protected readonly pendingField = signal<IssueFilterField | null>(null);
  protected readonly pendingValues = signal<string[]>([]);

  protected readonly availableFields = computed(() => {
    const usedFields = new Set(this.filters().map((filter) => filter.field));
    return this.fields().filter((field) => !usedFields.has(field));
  });

  protected updatePendingValues(values: string[]) {
    this.pendingValues.set(values);

    const field = this.pendingField();
    if (!field) return;

    this.filters.update((filters) => {
      if (values.length === 0) {
        return filters.filter((filter) => filter.field !== field);
      }

      const exists = filters.some((filter) => filter.field === field);
      if (exists) {
        return filters.map((filter) =>
          filter.field === field ? { ...filter, values } : filter,
        );
      }

      return [...filters, { field, operator: 'is', values }];
    });
  }

  protected resetPending() {
    this.pendingField.set(null);
    this.pendingValues.set([]);
  }

  protected backToFields() {
    this.resetPending();
  }
}
