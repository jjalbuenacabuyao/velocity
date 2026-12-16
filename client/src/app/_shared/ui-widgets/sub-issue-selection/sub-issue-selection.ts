import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { params } from '@signality/core';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { NgIcon } from '@ng-icons/core';
import { lucideWorkflow } from '@ng-icons/lucide';
import type { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { IssueQuery } from '@core/queries';

@Component({
  selector: 'vel-sub-issue-selection',
  imports: [
    HlmPopoverImports,
    HlmButtonImports,
    HlmTooltipImports,
    HlmSkeletonImports,
    NgIcon,
    RouterLink,
  ],
  templateUrl: './sub-issue-selection.html',
  styleUrl: './sub-issue-selection.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SubIssueSelection {
  readonly subIssueCount = input.required<number>();
  readonly issueId = input<string | null>(null);
  readonly align = input<'start' | 'end'>('end');

  private issueQueryService = inject(IssueQuery);

  private routeParams = params<{ workspaceId: string; teamId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly teamId = computed(() => this.routeParams().teamId);

  protected readonly workflowIcon = lucideWorkflow;

  readonly popoverState = signal<BrnDialogState | null>(null);

  readonly subIssueQuery = injectQuery(() => ({
    ...this.issueQueryService.getSubIssues(
      this.workspaceId() ?? '',
      this.issueId() ?? '',
    ),
    enabled:
      this.workspaceId() !== undefined &&
      this.issueId() !== null &&
      this.popoverState() === 'open',
  }));
  readonly subIssues = this.subIssueQuery.data;

  protected issueRoute(subIssueId: string) {
    return [
      '/workspaces',
      this.workspaceId(),
      'teams',
      this.teamId(),
      'issues',
      subIssueId,
    ];
  }
}
