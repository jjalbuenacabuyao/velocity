import { Component, output } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideRefreshCw, lucideTriangleAlert } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { EmptyState } from '../empty-state/empty-state';

@Component({
  selector: 'vel-issue-list-error',
  imports: [EmptyState, HlmButtonImports, NgIcon],
  templateUrl: './issue-list-error.html',
  host: { class: 'block w-full flex-1', role: 'alert' },
})
export class IssueListError {
  readonly retry = output<void>();

  protected readonly alertIcon = lucideTriangleAlert;
  protected readonly retryIcon = lucideRefreshCw;
}
