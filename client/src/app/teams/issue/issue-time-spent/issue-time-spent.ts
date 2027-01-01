import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { IssueQuery } from '@core/queries';
import { Issue } from '@_shared/types';
import { UserAvatar } from '@_shared/ui-widgets/user-avatar/user-avatar';
import { formatDuration } from '@_shared/utils';

@Component({
  selector: 'vel-issue-time-spent',
  imports: [RouterLink, HlmSkeletonImports, UserAvatar],
  templateUrl: './issue-time-spent.html',
})
export class IssueTimeSpent {
  readonly issue = input.required<Issue>();

  private readonly issueQueryService = inject(IssueQuery);

  private readonly timeSpentQuery = injectQuery(() =>
    this.issueQueryService.getTimeSpent(
      this.issue().workspaceId,
      this.issue().id,
    ),
  );
  protected readonly timeSpent = this.timeSpentQuery.data;
  protected readonly hasLoadError = this.timeSpentQuery.isError;

  protected readonly hasSubIssues = computed(
    () => this.issue().subIssueIds.length > 0,
  );

  protected readonly formatDuration = formatDuration;
}
