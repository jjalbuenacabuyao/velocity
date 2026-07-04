import { Component, computed, inject, signal } from '@angular/core';
import { params } from '@signality/core';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { DateTime } from 'luxon';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowDownWideNarrow,
  lucideArrowUpWideNarrow,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { ActivityQuery } from '../../../libs/queries';
import { activityFieldIconMapping } from '../../../libs/utils';
import { Activity } from '../../../libs/types';

type SortDirection = 'asc' | 'desc';

@Component({
  selector: 'vel-issue-activity-feed',
  imports: [NgIcon, HlmButtonImports, HlmTooltipImports, HlmSkeletonImports],
  templateUrl: './issue-activity-feed.html',
  styleUrl: './issue-activity-feed.css',
  viewProviders: [
    provideIcons({ lucideArrowDownWideNarrow, lucideArrowUpWideNarrow }),
  ],
})
export class IssueActivityFeed {
  private activityQuery = inject(ActivityQuery);

  readonly routeParams = params<{ workspaceId: string; issueId: string }>();
  readonly workspaceId = computed(() => this.routeParams().workspaceId);
  readonly issueId = computed(() => this.routeParams().issueId);

  readonly issueActivitiesQuery = injectQuery(() => ({
    ...this.activityQuery.getIssueActivities(
      this.workspaceId() ?? '',
      this.issueId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined && this.issueId() !== undefined,
  }));

  // Activities are fetched newest-first from the backend.
  readonly sortDirection = signal<SortDirection>('desc');

  protected readonly skeletonRows = [0, 1, 2];

  readonly activities = computed(() => {
    const activities = this.issueActivitiesQuery.data();
    if (!activities) return activities;

    return this.sortDirection() === 'desc'
      ? activities
      : [...activities].reverse();
  });

  toggleSortDirection() {
    this.sortDirection.update((direction) =>
      direction === 'desc' ? 'asc' : 'desc',
    );
  }

  getIcon(activity: Activity) {
    return activityFieldIconMapping[activity.activityField];
  }

  getActorName(activity: Activity) {
    return `${activity.createdBy.firstName} ${activity.createdBy.lastName}`;
  }

  getRelativeTime(activity: Activity) {
    return DateTime.fromISO(activity.createdAt).toRelative();
  }
}
