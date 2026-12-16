import {
  ChangeDetectionStrategy,
  Component,
  input,
  model,
} from '@angular/core';
import {
  IssueFilter,
  IssueFilterField,
  ISSUE_FILTER_FIELDS,
} from '@_shared/types';
import { IssueFilterAddButton } from './issue-filter-add-button/issue-filter-add-button';
import { IssueFilterChip } from './issue-filter-chip/issue-filter-chip';

@Component({
  selector: 'vel-issue-filter-bar',
  imports: [IssueFilterAddButton, IssueFilterChip],
  templateUrl: './issue-filter-bar.html',
  styleUrl: './issue-filter-bar.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IssueFilterBar {
  readonly filters = model<IssueFilter[]>([]);
  readonly fields = input<readonly IssueFilterField[]>(ISSUE_FILTER_FIELDS);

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
