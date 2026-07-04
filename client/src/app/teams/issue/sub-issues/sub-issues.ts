import { Component, computed, inject } from '@angular/core';
import { IssueQuery } from '../../../libs/queries';
import { params } from '@signality/core';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { NewSubIssuePopover } from './new-sub-issue-popover/new-sub-issue-popover';
import { SubIssueAccordion } from './sub-issue-accordion/sub-issue-accordion';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';

@Component({
  selector: 'vel-sub-issues',
  imports: [NewSubIssuePopover, SubIssueAccordion, HlmSkeletonImports],
  templateUrl: './sub-issues.html',
  styleUrl: './sub-issues.css',
})
export class SubIssues {
  private issueQuery = inject(IssueQuery);

  readonly routeParams = params<{ workspaceId: string; issueId: string }>();
  readonly workspaceId = computed(() => this.routeParams().workspaceId);
  readonly issueId = computed(() => this.routeParams().issueId);

  readonly subIssueQuery = injectQuery(() => ({
    ...this.issueQuery.getSubIssues(this.workspaceId(), this.issueId()),
    enabled: this.workspaceId() !== undefined && this.issueId() !== undefined,
  }));
  readonly subIssues = this.subIssueQuery.data;

  protected readonly skeletonRows = [0, 1];
}
