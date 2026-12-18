import { Component, input } from '@angular/core';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';

@Component({
  selector: 'vel-issue-card-skeleton',
  imports: [HlmSkeletonImports],
  templateUrl: './issue-card-skeleton.html',
  host: { class: 'block min-w-0', 'aria-hidden': 'true' },
})
export class IssueCardSkeleton {
  readonly lines = input<1 | 2>(2);
}
