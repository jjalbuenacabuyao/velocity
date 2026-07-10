import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { params } from '@signality/core';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus, lucideSearch } from '@ng-icons/lucide';
import type { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { IssueQuery } from '../../../../libs/queries';
import { Issue } from '../../../../libs/types';

@Component({
  selector: 'vel-link-issue-popover',
  imports: [
    HlmPopoverImports,
    HlmButtonImports,
    HlmInputImports,
    HlmSkeletonImports,
    HlmTooltipImports,
    NgIcon,
  ],
  templateUrl: './link-issue-popover.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  viewProviders: [provideIcons({ lucidePlus, lucideSearch })],
})
export class LinkIssuePopover {
  /** Issue ids to hide from results (self, already-linked, opposite relation). */
  readonly excludeIds = input<string[]>([]);
  readonly label = input<string>('Link an issue');

  readonly picked = output<Issue>();

  private issueQueryService = inject(IssueQuery);
  private routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly popoverState = signal<BrnDialogState | null>(null);
  readonly search = signal('');

  readonly searchQuery = injectQuery(() => ({
    ...this.issueQueryService.searchWorkspaceIssues(
      this.workspaceId() ?? '',
      this.search(),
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

  updateSearch(value: string) {
    this.search.set(value);
  }

  select(issue: Issue) {
    this.picked.emit(issue);
    this.popoverState.set('closed');
    this.search.set('');
  }
}
