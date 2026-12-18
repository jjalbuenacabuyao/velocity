import { Component, computed, input } from '@angular/core';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';

const TITLE_WIDTHS = ['w-2/5', 'w-3/5', 'w-1/2', 'w-1/3', 'w-2/3'];

@Component({
  selector: 'vel-issue-row-skeleton',
  imports: [HlmSkeletonImports],
  templateUrl: './issue-row-skeleton.html',
  host: { class: 'block h-8 min-w-0', 'aria-hidden': 'true' },
})
export class IssueRowSkeleton {
  readonly index = input(0);

  protected readonly titleWidth = computed(
    () => TITLE_WIDTHS[this.index() % TITLE_WIDTHS.length],
  );
}
