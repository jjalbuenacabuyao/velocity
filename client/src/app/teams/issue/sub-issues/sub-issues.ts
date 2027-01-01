import { Component, inject, input } from '@angular/core';
import { IssueQuery } from '@core/queries';
import { injectQuery } from '@tanstack/angular-query';
import { NewSubIssuePopover } from './new-sub-issue-popover/new-sub-issue-popover';
import { SubIssueAccordion } from './sub-issue-accordion/sub-issue-accordion';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { Issue } from '@_shared/types';

@Component({
  selector: 'vel-sub-issues',
  imports: [NewSubIssuePopover, SubIssueAccordion, HlmSkeletonImports],
  templateUrl: './sub-issues.html',
  styleUrl: './sub-issues.css',
  // Or a long title would widen the whole issue.
  host: { class: 'block min-w-0' },
})
export class SubIssues {
  private issueQuery = inject(IssueQuery);

  readonly issue = input.required<Issue>();

  readonly subIssueQuery = injectQuery(() => ({
    ...this.issueQuery.getSubIssues(this.issue().workspaceId, this.issue().id),
  }));
  readonly subIssues = this.subIssueQuery.data;

  protected readonly skeletonRows = [0, 1];
}
