import {
  Component,
  computed,
  inject,
  input,
  model,
  signal,
} from '@angular/core';
import { params } from '@signality/core';
import { injectQuery } from '@tanstack/angular-query';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideChevronLeft,
  lucideListFilter,
  lucidePlus,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { CustomFieldQuery, MilestoneQuery } from '@core/queries';
import {
  IssueFilter,
  IssueFilterField,
  ISSUE_FILTER_FIELDS,
} from '@_shared/types';
import { issueFilterFieldMeta } from '@_shared/utils';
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
})
export class IssueFilterAddButton {
  readonly filters = model<IssueFilter[]>([]);
  readonly fields = input<readonly IssueFilterField[]>(ISSUE_FILTER_FIELDS);
  readonly appearance = input<'filter' | 'plus'>('filter');

  protected readonly fieldMeta = issueFilterFieldMeta;
  protected readonly pendingField = signal<IssueFilterField | null>(null);
  protected readonly pendingValues = signal<string[]>([]);

  private readonly milestoneQuery = inject(MilestoneQuery);
  private readonly customFieldQuery = inject(CustomFieldQuery);
  private readonly routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  private readonly milestonesQuery = injectQuery(() => ({
    ...this.milestoneQuery.getWorkspaceMilestones(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  private readonly customFieldsQuery = injectQuery(() => ({
    ...this.customFieldQuery.getCustomFields(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));

  // Not every workspace has these, and without any there is nothing to pick.
  private readonly unusedFields = computed(() => {
    const unused = new Set<IssueFilterField>();
    if (!this.milestonesQuery.data()?.length) unused.add('milestone');
    if (!this.customFieldsQuery.data()?.length) unused.add('customField');

    return unused;
  });

  protected readonly availableFields = computed(() => {
    const usedFields = new Set(this.filters().map((filter) => filter.field));

    return this.fields().filter(
      (field) => !usedFields.has(field) && !this.unusedFields().has(field),
    );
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
