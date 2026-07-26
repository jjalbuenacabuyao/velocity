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
  /** Issue ids to hide from results (self, already-linked, opposite relation). */
  readonly excludeIds = input<string[]>([]);
  readonly label = input<string>('Link an issue');
  /** Render the trigger as a text button ("+ label") instead of icon-only. */
  readonly showLabel = input(false);
  /**
   * When non-empty, the popover first shows a relation chooser; the chosen
   * option's id is emitted alongside the picked issue.
   */
  readonly relationOptions = input<{ id: string; label: string }[]>([]);

  readonly picked = output<{ issue: Issue; relationId: string | null }>();

  private issueQueryService = inject(IssueQuery);
  private routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly popoverState = signal<BrnDialogState | null>(null);
  readonly search = signal('');
  readonly debouncedSearch = debounced(this.search, 300);
  readonly selectedRelation = signal<string | null>(null);

  // Reset the chooser/search back to the initial step whenever the popover closes.
  private resetOnClose = effect(() => {
    if (this.popoverState() === 'closed') {
      this.selectedRelation.set(null);
      this.search.set('');
    }
  });

  readonly searchQuery = injectQuery(() => ({
    ...this.issueQueryService.searchWorkspaceIssues(
      this.workspaceId() ?? '',
      this.debouncedSearch(),
    ),
    enabled:
      this.workspaceId() !== undefined && this.popoverState() === 'open',
  }));

  readonly results = computed(() => {
    const exclude = new Set(this.excludeIds());
    return (this.searchQuery.data() ?? []).filter(
      (issue) => !exclude.has(issue.id),
    );
  });

  // Content-sized viewport: grows with results up to 8 rows (256px), then scrolls.
  // A CDK virtual-scroll viewport needs an explicit height (it can't auto-size).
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

  /** True once the search step should show: no chooser, or a relation picked. */
  readonly showSearch = computed(
    () => this.relationOptions().length === 0 || this.selectedRelation() !== null,
  );

  select(issue: Issue) {
    this.picked.emit({ issue, relationId: this.selectedRelation() });
    this.popoverState.set('closed');
    this.search.set('');
    this.selectedRelation.set(null);
  }
}
