import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import {
  CdkFixedSizeVirtualScroll,
  CdkVirtualForOf,
  CdkVirtualScrollViewport,
} from '@angular/cdk/scrolling';
import { debounced, params } from '@signality/core';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronLeft, lucidePlus, lucideSearch } from '@ng-icons/lucide';
import type { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { IssueQuery } from '@core/queries';
import { Issue } from '@_shared/types';

@Component({
  selector: 'vel-link-issue-popover',
  imports: [
    HlmPopoverImports,
    HlmButtonImports,
    HlmInputImports,
    HlmSkeletonImports,
    HlmTooltipImports,
    NgIcon,
    CdkVirtualScrollViewport,
    CdkFixedSizeVirtualScroll,
    CdkVirtualForOf,
  ],
  templateUrl: './link-issue-popover.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  viewProviders: [provideIcons({ lucidePlus, lucideSearch, lucideChevronLeft })],
})
export class LinkIssuePopover {
  readonly excludeIds = input<string[]>([]);
  readonly label = input<string>('Link an issue');
  readonly showLabel = input(false);
  readonly relationOptions = input<{ id: string; label: string }[]>([]);

  readonly picked = output<{ issue: Issue; relationId: string | null }>();

  private issueQueryService = inject(IssueQuery);
  private routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly popoverState = signal<BrnDialogState | null>(null);
  readonly search = signal('');
  readonly debouncedSearch = debounced(this.search, 300);
  readonly selectedRelation = signal<string | null>(null);

  private resetOnClose = effect(() => {
    if (this.popoverState() === 'closed') {
      this.selectedRelation.set(null);
      this.search.set('');
    }
  });

  readonly showSearch = computed(
    () => this.relationOptions().length === 0 || this.selectedRelation() !== null,
  );

  readonly searchQuery = injectQuery(() => ({
    ...this.issueQueryService.searchWorkspaceIssues(
      this.workspaceId() ?? '',
      this.debouncedSearch(),
    ),
    // Opening shows the relation choice first; nothing lists issues until then.
    enabled:
      this.workspaceId() !== undefined &&
      this.popoverState() === 'open' &&
      this.showSearch(),
  }));

  readonly results = computed(() => {
    const exclude = new Set(this.excludeIds());
    return (this.searchQuery.data() ?? []).filter(
      (issue) => !exclude.has(issue.id),
    );
  });

  readonly viewportHeight = computed(() => Math.min(this.results().length, 8) * 32);

  trackIssueId = (_: number, issue: Issue) => issue.id;

  updateSearch(value: string) {
    this.search.set(value);
  }

  chooseRelation(id: string) {
    this.selectedRelation.set(id);
  }

  back() {
    this.selectedRelation.set(null);
    this.search.set('');
  }

  select(issue: Issue) {
    this.picked.emit({ issue, relationId: this.selectedRelation() });
    this.popoverState.set('closed');
    this.search.set('');
    this.selectedRelation.set(null);
  }
}
