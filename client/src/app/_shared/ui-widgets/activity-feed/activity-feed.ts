import {
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { params } from '@signality/core';
import { injectMutation, injectQuery } from '@tanstack/angular-query';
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
  SubscriptionQuery,
} from '@core/queries';
import { SubscriptionMutation } from '@core/mutations';
import { activityFieldIconMapping } from '@_shared/utils';
import { Activity, Comment, Thread } from '@_shared/types';
import { injectFeedRealtime } from '@core/realtime';
import {
  ActivityFilter,
  ActivityTopic,
} from './activity-filter/activity-filter';
import { CommentComposer } from './comment-composer/comment-composer';
import { CommentItem } from './comment-item/comment-item';

type SortDirection = 'asc' | 'desc';

type FeedEntry =
  { kind: 'activity'; item: Activity } | { kind: 'comment'; item: Comment };

type ActiveCommentAction = {
  type: 'reply' | 'edit';
  commentId: string;
} | null;

function topicOf(entry: FeedEntry): ActivityTopic {
  return entry.kind === 'comment' ? 'comment' : entry.item.activityField;
}

@Component({
  selector: 'vel-activity-feed',
  imports: [
    NgIcon,
    HlmButtonImports,
    HlmTooltipImports,
    HlmSkeletonImports,
    ActivityFilter,
    CommentComposer,
    CommentItem,
  ],
  templateUrl: './activity-feed.html',
  styleUrl: '../../styles/timeline.css',
  viewProviders: [
    provideIcons({
      lucideArrowDownWideNarrow,
      lucideArrowUpWideNarrow,
      lucideBell,
      lucideBellOff,
    }),
  ],
})
export class ActivityFeed {
  readonly thread = input.required<Thread>();
  /** An issue's assignee always follows it. */
  readonly assigneeId = input<string | null>(null);

  private readonly realtimeFeed = injectFeedRealtime(() => this.thread());

  private activityQuery = inject(ActivityQuery);
  private commentQuery = inject(CommentQuery);
  private currentUserQuery = inject(CurrentUserQuery);
  private subscriptionQueryService = inject(SubscriptionQuery);
  private subscriptionMutationService = inject(SubscriptionMutation);

  readonly routeParams = params<{ workspaceId: string }>();
  readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly activitiesQuery = injectQuery(() => ({
    ...this.activityQuery.getActivities(
      this.workspaceId() ?? '',
      this.thread(),
    ),
    enabled: this.workspaceId() !== undefined,
  }));

  readonly commentsQuery = injectQuery(() => ({
    ...this.commentQuery.getComments(this.workspaceId() ?? '', this.thread()),
    enabled: this.workspaceId() !== undefined,
  }));

  readonly meQuery = injectQuery(() => this.currentUserQuery.getMe());
  readonly currentUserId = computed(() => this.meQuery.data()?.id);

  readonly isAssignee = computed(
    () =>
      this.assigneeId() !== null && this.assigneeId() === this.currentUserId(),
  );

  readonly subscriptionQuery = injectQuery(() => ({
    ...this.subscriptionQueryService.getSubscription(
      this.workspaceId() ?? '',
      this.thread(),
    ),
    enabled: this.workspaceId() !== undefined,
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
    ...this.subscriptionMutationService.subscribe(
      this.workspaceId()!,
      this.thread(),
    ),
  }));
  readonly unsubscribeMutation = injectMutation(() => ({
    ...this.subscriptionMutationService.unsubscribe(
      this.workspaceId()!,
      this.thread(),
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
    () => this.activitiesQuery.isPending() || this.commentsQuery.isPending(),
  );

  readonly mergedEntries = computed<FeedEntry[] | undefined>(() => {
    const activities = this.activitiesQuery.data();
    const comments = this.commentsQuery.data();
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

  protected readonly filter = linkedSignal<string, ReadonlySet<ActivityTopic>>({
    source: () => this.thread().id,
    computation: () => new Set(),
  });

  // A comment being edited or replied to always stays, with what is typed.
  protected readonly shownEntries = computed(() => {
    const filter = this.filter();
    const entries = this.mergedEntries();
    if (filter.size === 0) return entries;

    const activeId = this.activeAction()?.commentId;

    return entries?.filter(
      (entry) =>
        filter.has(topicOf(entry)) ||
        (entry.kind === 'comment' &&
          [entry.item, ...entry.item.replies].some(
            ({ id }) => id === activeId,
          )),
    );
  });

  /** So that a comment doesn't disappear as it is posted. */
  protected showComments() {
    this.filter.update((filter) =>
      filter.size === 0 ? filter : new Set([...filter, 'comment']),
    );
  }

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
