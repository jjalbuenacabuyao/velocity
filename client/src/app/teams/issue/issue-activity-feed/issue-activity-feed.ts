import { Component, computed, inject, input, signal } from '@angular/core';
import { params } from '@signality/core';
import {
  injectMutation,
  injectQuery,
} from '@tanstack/angular-query-experimental';
import { DateTime } from 'luxon';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowDownWideNarrow,
  lucideArrowUpWideNarrow,
  lucideBell,
  lucideBellOff,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import {
  ActivityQuery,
  CommentQuery,
  CurrentUserQuery,
  IssueSubscriptionQuery,
} from '@core/queries';
import { IssueSubscriptionMutation } from '@core/mutations';
import { activityFieldIconMapping } from '@_shared/utils';
import { Activity, Comment, Issue } from '@_shared/types';
import { injectIssueFeedRealtime } from '@core/realtime';
import { CommentComposer } from './comment-composer/comment-composer';
import { CommentItem } from './comment-item/comment-item';

type SortDirection = 'asc' | 'desc';

type FeedEntry =
  | { kind: 'activity'; item: Activity }
  | { kind: 'comment'; item: Comment };

type ActiveCommentAction = {
  type: 'reply' | 'edit';
  commentId: string;
} | null;

@Component({
  selector: 'vel-issue-activity-feed',
  imports: [
    NgIcon,
    HlmButtonImports,
    HlmTooltipImports,
    HlmSkeletonImports,
    CommentComposer,
    CommentItem,
  ],
  templateUrl: './issue-activity-feed.html',
  styleUrl: './issue-activity-feed.css',
  viewProviders: [
    provideIcons({
      lucideArrowDownWideNarrow,
      lucideArrowUpWideNarrow,
      lucideBell,
      lucideBellOff,
    }),
  ],
})
export class IssueActivityFeed {
  readonly issue = input.required<Issue>();

  private readonly realtimeFeed = injectIssueFeedRealtime();

  private activityQuery = inject(ActivityQuery);
  private commentQuery = inject(CommentQuery);
  private currentUserQuery = inject(CurrentUserQuery);
  private issueSubscriptionQueryService = inject(IssueSubscriptionQuery);
  private issueSubscriptionMutationService = inject(IssueSubscriptionMutation);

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

  readonly issueCommentsQuery = injectQuery(() => ({
    ...this.commentQuery.getIssueComments(
      this.workspaceId() ?? '',
      this.issueId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined && this.issueId() !== undefined,
  }));

  readonly meQuery = injectQuery(() => this.currentUserQuery.getMe());
  readonly currentUserId = computed(() => this.meQuery.data()?.id);

  readonly isAssignee = computed(
    () =>
      this.issue().assigneeId !== null &&
      this.issue().assigneeId === this.currentUserId(),
  );

  readonly subscriptionQuery = injectQuery(() => ({
    ...this.issueSubscriptionQueryService.getSubscription(
      this.workspaceId() ?? '',
      this.issueId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined && this.issueId() !== undefined,
  }));
  readonly subscribed = computed(
    () => this.subscriptionQuery.data()?.subscribed ?? false,
  );
  protected readonly subscribeLabel = computed(() => {
    if (!this.subscribed()) return 'Subscribe';
    return this.isAssignee()
      ? 'Assignees are automatically subscribed'
      : 'Unsubscribe';
  });

  readonly subscribeMutation = injectMutation(() => ({
    ...this.issueSubscriptionMutationService.subscribe(
      this.workspaceId()!,
      this.issueId()!,
    ),
  }));
  readonly unsubscribeMutation = injectMutation(() => ({
    ...this.issueSubscriptionMutationService.unsubscribe(
      this.workspaceId()!,
      this.issueId()!,
    ),
  }));

  toggleSubscription() {
    if (this.subscribed()) {
      if (this.isAssignee()) return;
      this.unsubscribeMutation.mutate();
    } else {
      this.subscribeMutation.mutate();
    }
  }

  readonly sortDirection = signal<SortDirection>('desc');
  protected readonly sortLabel = computed(() =>
    this.sortDirection() === 'desc' ? 'Newest first' : 'Oldest first',
  );

  protected readonly skeletonRows = [0, 1, 2];

  readonly isPending = computed(
    () =>
      this.issueActivitiesQuery.isPending() ||
      this.issueCommentsQuery.isPending(),
  );

  readonly mergedEntries = computed<FeedEntry[] | undefined>(() => {
    const activities = this.issueActivitiesQuery.data();
    const comments = this.issueCommentsQuery.data();
    if (!activities || !comments) return undefined;

    const entries: FeedEntry[] = [
      ...activities.map((item): FeedEntry => ({ kind: 'activity', item })),
      ...comments.map((item): FeedEntry => ({ kind: 'comment', item })),
    ];

    entries.sort(
      (a, b) => Date.parse(b.item.createdAt) - Date.parse(a.item.createdAt),
    );

    return this.sortDirection() === 'desc' ? entries : entries.reverse();
  });

  readonly activeAction = signal<ActiveCommentAction>(null);
  readonly actionsLocked = computed(() => this.activeAction() !== null);

  toggleSortDirection() {
    this.sortDirection.update((direction) =>
      direction === 'desc' ? 'asc' : 'desc',
    );
  }

  toggleReply(commentId: string) {
    const current = this.activeAction();
    const alreadyOpen =
      current?.type === 'reply' && current.commentId === commentId;

    this.activeAction.set(alreadyOpen ? null : { type: 'reply', commentId });
  }

  requestEdit(commentId: string) {
    this.activeAction.set({ type: 'edit', commentId });
  }

  clearActiveAction() {
    this.activeAction.set(null);
  }

  isEditing(commentId: string): boolean {
    const current = this.activeAction();
    return current?.type === 'edit' && current.commentId === commentId;
  }

  isReplyOpen(commentId: string): boolean {
    const current = this.activeAction();
    return current?.type === 'reply' && current.commentId === commentId;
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
