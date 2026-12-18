import { Component, computed, input, output } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideInbox, lucidePlus, lucideSearchX } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { EmptyState } from '../empty-state/empty-state';
import { IssueListScope } from '../issue-group-feed/issue-group-feed';

@Component({
  selector: 'vel-issue-list-empty',
  imports: [EmptyState, HlmButtonImports, NgIcon],
  templateUrl: './issue-list-empty.html',
  host: { class: 'block w-full flex-1' },
})
export class IssueListEmpty {
  readonly scope = input<IssueListScope | undefined>(undefined);
  readonly search = input('');
  readonly filterCount = input(0);

  readonly create = output<void>();
  readonly clearFilters = output<void>();

  protected readonly plusIcon = lucidePlus;

  private readonly searchTerm = computed(() => this.search().trim());
  protected readonly isFiltered = computed(
    () => this.searchTerm() !== '' || this.filterCount() > 0,
  );

  protected readonly content = computed(() => {
    const term = this.searchTerm();
    const hasFilters = this.filterCount() > 0;

    if (term !== '' || hasFilters) {
      return {
        icon: lucideSearchX,
        title:
          term !== ''
            ? `No issues match “${term}”`
            : 'No issues match these filters',
        description:
          term !== '' && hasFilters
            ? 'Try a different search or remove a filter.'
            : term !== ''
              ? 'Try a different search.'
              : 'Try removing a filter.',
      };
    }

    if (this.scope()?.kind === 'me') {
      return {
        icon: lucideInbox,
        title: 'Nothing assigned to you',
        description: 'Issues assigned to you will show up here.',
      };
    }

    return {
      icon: lucideInbox,
      title: 'No issues yet',
      description: 'Create an issue to start tracking work.',
    };
  });

  protected readonly resetLabel = computed(() => {
    const hasSearch = this.searchTerm() !== '';
    const hasFilters = this.filterCount() > 0;

    if (hasSearch && hasFilters) return 'Clear search and filters';
    return hasSearch ? 'Clear search' : 'Clear filters';
  });
}
