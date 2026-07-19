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
import { IssueFilterField } from '../../../types';
import { injectIssueFilterOptions } from '../issue-filter-options';

@Component({
  selector: 'vel-issue-filter-value-select',
  imports: [NgIcon, HlmInputGroupImports, HlmSkeletonImports],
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

  protected updateSearch(event: Event) {
    this.search.set((event.target as HTMLInputElement).value);
  }
}
