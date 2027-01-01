import {
  afterRenderEffect,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from '@angular/core';
import { injectMutation, injectQuery } from '@tanstack/angular-query';
import {
  CdkDrag,
  CdkDragDrop,
  CdkDropList,
  CdkDropListGroup,
} from '@angular/cdk/drag-drop';
import {
  CdkFixedSizeVirtualScroll,
  CdkVirtualForOf,
  CdkVirtualScrollViewport,
} from '@angular/cdk/scrolling';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus } from '@ng-icons/lucide';
import { GroupGlyph } from '@_shared/ui-widgets/group-glyph/group-glyph';
import { IssueListEmpty } from '@_shared/ui-widgets/issue-list-empty/issue-list-empty';
import { IssueListError } from '@_shared/ui-widgets/issue-list-error/issue-list-error';
import { matArrowDropDownOutline } from '@ng-icons/material-icons/outline';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import {
  IssueQuery,
  PriorityLevelQuery,
  StatusQuery,
  TagQuery,
  UserQuery,
} from '@core/queries';
import { IssueSummaryQueryParams } from '@core/queries/issue-query';
import { IssueMutation } from '@core/mutations';
import {
  IssueFilter,
  IssueQueryFilter,
  UpdateIssueRequest,
} from '@_shared/types';
import {
  dropsIntoAnotherTeam,
  generateLexicographicalOrder,
  getGroupOptionsFromCounts,
  GroupOption,
  groupingToFilterField,
  IssueGroupingRefs,
  withGroupFilter,
} from '@_shared/utils';
import { NewIssueDialog } from '../../../workspaces/new-issue-dialog/new-issue-dialog';
import { IssueBulkBar } from '../issue-bulk-bar/issue-bulk-bar';
import { IssueCard } from '../issue-card/issue-card';
import { IssueCardSkeleton } from '../issue-card-skeleton/issue-card-skeleton';
import {
  DEFAULT_ISSUE_VIEW_SETTINGS,
  IssueGroupingOptionValue,
  IssueViewSettings,
} from '../team-issues-view-settings/issue-view-settings';
import { params } from '@signality/core';
import { toast } from '@spartan-ng/brain/sonner';
import {
  IssueGroupFeed,
  IssueListScope,
} from '@_shared/ui-widgets/issue-group-feed/issue-group-feed';
import { IssueGroupSummary } from '@_shared/ui-widgets/issue-group-summary/issue-group-summary';
import {
  BoardLaneFeedSnapshot,
  boardSubGroupKey,
  BoardSubSummary,
  BoardVirtualRow,
  buildBoardVirtualRows,
  getBoardFeedKeysNearRange,
  resolveBoardIssueDrop,
} from './board-virtualization';
import { refetchFailed } from '../refetch-failed';
import { injectGroupingLookups } from '../grouping-lookups';
import { injectIssueSelection } from '../issue-selection';
import { followRenderedRange } from '@_shared/ui-widgets/virtual-scroll-load-more/virtual-scroll-load-more';
import { TOUCH_DRAG_DELAY } from '@_shared/utils/touch-drag';

type IssueCreationDefaults = {
  defaultStatusId: string | null;
  defaultPriorityLevelId: string | null;
  defaultAssigneeId: string | null;
  defaultProjectId: string | null;
  defaultSprintId: string | null;
  defaultTeamId: string | null;
};

const EMPTY_ISSUE_CREATION_DEFAULTS: IssueCreationDefaults = {
  defaultStatusId: null,
  defaultPriorityLevelId: null,
  defaultAssigneeId: null,
  defaultProjectId: null,
  defaultSprintId: null,
  defaultTeamId: null,
};

// A lane the summary counts nothing in asks for nothing: these stand in for the
// feed and the sub-summary it would otherwise mount.
const EMPTY_LANE_FEED: BoardLaneFeedSnapshot = {
  issues: [],
  isPending: false,
  isFetchingNextPage: false,
  hasNextPage: false,
};
const EMPTY_LANE_SUB_SUMMARY: BoardSubSummary = {
  options: [],
  isPending: false,
};

@Component({
  selector: 'vel-board',
  imports: [
    NgIcon,
    HlmButtonImports,
    HlmSkeletonImports,
    IssueBulkBar,
    IssueCard,
    IssueCardSkeleton,
    NewIssueDialog,
    GroupGlyph,
    IssueListEmpty,
    IssueListError,
    CdkDropListGroup,
    CdkDropList,
    CdkDrag,
    IssueGroupFeed,
    IssueGroupSummary,
    CdkVirtualScrollViewport,
    CdkFixedSizeVirtualScroll,
    CdkVirtualForOf,
  ],
  templateUrl: './board.html',
  styleUrl: './board.css',
  viewProviders: [provideIcons({ lucidePlus, matArrowDropDownOutline })],
})
export class Board {
  protected readonly dragStartDelay = TOUCH_DRAG_DELAY;

  readonly feedScope = input<IssueListScope | undefined>(undefined);
  readonly settings = input<IssueViewSettings>(DEFAULT_ISSUE_VIEW_SETTINGS);
  readonly search = input<string>('');
  readonly filters = input<IssueFilter[]>([]);
  readonly defaultAssigneeId = input<string | null>(null);
  readonly resetFilters = output<void>();

  private readonly statusQueryService = inject(StatusQuery);
  private readonly priorityLevelQueryService = inject(PriorityLevelQuery);
  private readonly userQueryService = inject(UserQuery);
  private readonly tagQueryService = inject(TagQuery);
  private readonly issueQueryService = inject(IssueQuery);
  private readonly issueMutationService = inject(IssueMutation);

  private readonly routeParams = params<{ workspaceId: string }>();
  readonly workspaceId = computed(() => this.routeParams().workspaceId);

  private readonly scopedTeamId = computed(() => {
    const feedScope = this.feedScope();
    return feedScope?.kind === 'team' ? feedScope.teamId : undefined;
  });

  readonly statusQuery = injectQuery(() => ({
    ...this.statusQueryService.getWorkspaceStatuses(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly statuses = this.statusQuery.data;

  readonly priorityLevelsQuery = injectQuery(() => ({
    ...this.priorityLevelQueryService.getWorkspacePriorityLevels(
      this.workspaceId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly priorityLevels = this.priorityLevelsQuery.data;

  readonly membersQuery = injectQuery(() => ({
    ...this.userQueryService.getWorkspaceMembers(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly members = this.membersQuery.data;

  readonly tagsQuery = injectQuery(() => ({
    ...this.tagQueryService.getWorkspaceTags(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly tags = this.tagsQuery.data;

  private readonly lookups = injectGroupingLookups(
    this.workspaceId,
    this.feedScope,
    this.settings,
  );

  private readonly groupingRefs = computed<IssueGroupingRefs>(() => ({
    statuses: this.statuses() ?? [],
    priorityLevels: this.priorityLevels() ?? [],
    members: this.members() ?? [],
    projects: this.lookups.projects(),
    sprints: this.lookups.sprints() ?? [],
    everySprint: this.lookups.sprints() !== undefined,
    tags: this.tags() ?? [],
    teams: this.lookups.teams(),
  }));

  /**
   * A board is its lanes, and "no grouping" has none, so it would show nothing
   * at all. It lays out status lanes instead. The stored setting is left as it
   * is: the list view shares it, and an ungrouped list is a fine thing to have.
   */
  protected readonly effectiveGrouping = computed<IssueGroupingOptionValue>(
    () => {
      const { grouping } = this.settings();
      return grouping === 'none' ? 'status' : grouping;
    },
  );

  private readonly summaryParams = computed<IssueSummaryQueryParams>(() => ({
    filters: this.filters(),
    search: this.search(),
    groupBy: this.effectiveGrouping(),
  }));

  readonly summaryQuery = injectQuery(() => {
    const feedScope = this.feedScope();
    const workspaceId = this.workspaceId() ?? '';
    const summaryParams = this.summaryParams();
    const enabled = feedScope !== undefined && this.workspaceId() !== undefined;

    if (!feedScope) {
      return {
        ...this.issueQueryService.teamIssuesSummary(
          workspaceId,
          '',
          summaryParams,
        ),
        enabled: false,
      };
    }

    switch (feedScope.kind) {
      case 'team':
        return {
          ...this.issueQueryService.teamIssuesSummary(
            workspaceId,
            feedScope.teamId,
            summaryParams,
          ),
          enabled,
        };
      case 'project':
        return {
          ...this.issueQueryService.projectIssuesSummary(
            workspaceId,
            feedScope.projectId,
            summaryParams,
          ),
          enabled,
        };
      case 'me':
        return {
          ...this.issueQueryService.myIssuesSummary(workspaceId, summaryParams),
          enabled,
        };
    }
  });

  readonly laneOptions = computed<GroupOption[]>(() => {
    const counts: Record<string, number> = {};
    for (const group of this.summaryQuery.data()?.groups ?? []) {
      counts[group.groupKey] = group.count;
    }

    return getGroupOptionsFromCounts(
      this.effectiveGrouping(),
      this.groupingRefs(),
      counts,
      true,
    );
  });

  readonly groupFilterField = computed(() =>
    groupingToFilterField(this.effectiveGrouping()),
  );

  readonly subFilterField = computed(() =>
    groupingToFilterField(this.settings().subGrouping),
  );

  readonly hasSubGrouping = computed(() => {
    const grouping = this.effectiveGrouping();
    const subGrouping = this.settings().subGrouping;
    return subGrouping !== 'none' && subGrouping !== grouping;
  });

  subScopedFilters(lane: GroupOption): IssueQueryFilter[] {
    return withGroupFilter(this.filters(), this.groupFilterField()!, lane.id);
  }

  subOptionsFor(counts: Record<string, number>): GroupOption[] {
    return getGroupOptionsFromCounts(
      this.settings().subGrouping,
      this.groupingRefs(),
      counts,
    );
  }

  private readonly newIssueDialog =
    viewChild.required<NewIssueDialog>('newIssueDialog');
  private readonly feeds = viewChildren(IssueGroupFeed);
  private readonly summaries = viewChildren(IssueGroupSummary);
  private readonly viewports = viewChildren(CdkVirtualScrollViewport);
  private readonly collapsedSubGroups = signal<Set<string>>(new Set());
  readonly issueCreationDefaults = signal<IssueCreationDefaults>(
    EMPTY_ISSUE_CREATION_DEFAULTS,
  );

  private readonly feedSnapshotsByKey = computed(() => {
    const snapshots = new Map<string, BoardLaneFeedSnapshot>();
    for (const feed of this.feeds()) {
      const key = feed.resolvedFeedKey();
      if (key === undefined) continue;
      snapshots.set(key, {
        issues: feed.issues(),
        isPending: feed.isPending(),
        isFetchingNextPage: feed.isFetchingNextPage(),
        hasNextPage: feed.hasNextPage(),
      });
    }
    return snapshots;
  });

  private readonly laneSubSummaries = computed(() => {
    const map = new Map<string, BoardSubSummary>();
    const subGrouping = this.settings().subGrouping;
    const refs = this.groupingRefs();
    for (const summary of this.summaries()) {
      map.set(summary.summaryKey(), {
        options: getGroupOptionsFromCounts(subGrouping, refs, summary.counts()),
        isPending: summary.isPending(),
      });
    }
    return map;
  });

  private readonly laneRows = computed(() => {
    const settings = this.settings();
    const grouping = this.effectiveGrouping();
    const collapsed = this.collapsedSubGroups();
    const feeds = this.feedSnapshotsByKey();
    const subSummaries = this.laneSubSummaries();
    const hasSubGrouping = this.hasSubGrouping();

    const map = new Map<string, BoardVirtualRow[]>();
    for (const lane of this.laneOptions()) {
      const isEmpty = lane.count === 0;
      if (hasSubGrouping) {
        const subSummary = isEmpty
          ? EMPTY_LANE_SUB_SUMMARY
          : subSummaries.get(lane.id);
        const subFeeds = new Map<string, BoardLaneFeedSnapshot>();
        for (const option of subSummary?.options ?? []) {
          const feed = feeds.get(`${lane.id}/${option.id}`);
          if (feed) subFeeds.set(option.id, feed);
        }
        map.set(
          lane.id,
          buildBoardVirtualRows(
            lane,
            grouping,
            settings.subGrouping,
            collapsed,
            undefined,
            subSummary,
            subFeeds,
          ),
        );
      } else {
        map.set(
          lane.id,
          buildBoardVirtualRows(
            lane,
            grouping,
            settings.subGrouping,
            collapsed,
            isEmpty ? EMPTY_LANE_FEED : feeds.get(lane.id),
            undefined,
            new Map(),
          ),
        );
      }
    }
    return map;
  });

  protected readonly selection = injectIssueSelection(
    computed(() => [...this.laneRows().values()].flat()),
    this.feedScope,
  );

  virtualRowsFor(lane: GroupOption): BoardVirtualRow[] {
    return this.laneRows().get(lane.id) ?? [];
  }

  constructor() {
    afterRenderEffect((onCleanup) => {
      const viewports = this.viewports();
      const lanes = this.laneOptions();
      const subscriptions = viewports.map((viewport, index) => {
        const lane = lanes[index];
        return followRenderedRange(viewport, (range) => {
          if (!lane) return;
          this.loadLaneFeedsNearRange(
            untracked(() => this.virtualRowsFor(lane)),
            range,
          );
        });
      });
      onCleanup(() => subscriptions.forEach((sub) => sub.unsubscribe()));
    });
  }

  private readonly feedsByKey = computed(() => {
    const map = new Map<string, IssueGroupFeed>();
    for (const feed of this.feeds()) {
      const key = feed.resolvedFeedKey();
      if (key !== undefined) map.set(key, feed);
    }
    return map;
  });

  private loadLaneFeedsNearRange(
    rows: BoardVirtualRow[],
    range: { start: number; end: number },
  ) {
    const feeds = this.feedsByKey();
    for (const feedKey of getBoardFeedKeysNearRange(rows, range, 15)) {
      feeds.get(feedKey)?.loadMore();
    }
  }

  private readonly reorderMutation = injectMutation(() => ({
    ...this.issueMutationService.reorder(
      this.workspaceId() ?? '',
      this.scopedTeamId(),
    ),
  }));

  readonly isManualSort = computed(
    () => this.settings().sortField === 'manual',
  );

  /**
   * Something the board needs failed to load. The error is drawn over the lanes
   * because the feeds live inside them and must stay mounted to retry.
   */
  readonly hasLoadError = computed(
    () =>
      this.statusQuery.isError() ||
      this.priorityLevelsQuery.isError() ||
      this.membersQuery.isError() ||
      this.lookups.hasError() ||
      this.summaryQuery.isError() ||
      this.feeds().some((feed) => feed.hasError()) ||
      this.summaries().some((summary) => summary.hasError()),
  );

  readonly isEmptyBoard = computed(
    () =>
      this.summaryQuery.data()?.total === 0 &&
      !this.summaryQuery.isPlaceholderData() &&
      !this.hasLoadError(),
  );

  readonly isRefreshing = computed(
    () =>
      this.summaryQuery.isPlaceholderData() ||
      this.feeds().some((feed) => feed.isPlaceholderData()) ||
      this.summaries().some((summary) => summary.isPlaceholderData()),
  );

  retry() {
    this.lookups.retry();
    refetchFailed([
      this.statusQuery,
      this.priorityLevelsQuery,
      this.membersQuery,
      this.summaryQuery,
    ]);
    for (const feed of this.feeds()) {
      if (feed.hasError()) feed.retry();
    }
    for (const summary of this.summaries()) {
      if (summary.hasError()) summary.retry();
    }
  }

  onDrop(
    event: CdkDragDrop<BoardVirtualRow[]>,
    rows: BoardVirtualRow[],
    renderedRange: { start: number; end: number },
  ) {
    const draggedRow = event.item.data as BoardVirtualRow;
    const renderedRows = rows.slice(renderedRange.start, renderedRange.end);
    const sameContainer = event.previousContainer === event.container;
    const resolution = resolveBoardIssueDrop(
      renderedRows,
      event.previousIndex,
      event.currentIndex,
      draggedRow,
      sameContainer,
    );
    if (!resolution || draggedRow.kind !== 'issue') return;

    if (resolution.sameBucket && !this.isManualSort()) {
      toast.info('Switch sorting to Manual to reorder issues.');
      return;
    }

    if (dropsIntoAnotherTeam(draggedRow.issue, resolution.fieldUpdates)) {
      toast.info('Dragging can’t move an issue to another team.');
      return;
    }

    const order = generateLexicographicalOrder(
      resolution.orderBefore,
      resolution.orderAfter,
    );
    const req: UpdateIssueRequest = resolution.sameBucket
      ? { order }
      : { ...resolution.fieldUpdates, order };

    this.reorderMutation.mutate({ id: draggedRow.issue.id, req });
  }

  trackVirtualRow(_index: number, row: BoardVirtualRow) {
    return row.key;
  }

  subGroupKey(laneId: string, subGroupId: string) {
    return boardSubGroupKey(
      this.effectiveGrouping(),
      laneId,
      this.settings().subGrouping,
      subGroupId,
    );
  }

  isSubGroupCollapsed(key: string) {
    return this.collapsedSubGroups().has(key);
  }

  toggleSubGroup(key: string) {
    this.collapsedSubGroups.update((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  openNewIssue(lane: GroupOption | null, subGroup: GroupOption | null) {
    this.issueCreationDefaults.set({
      defaultStatusId:
        subGroup?.defaultStatusId ?? lane?.defaultStatusId ?? null,
      defaultPriorityLevelId:
        subGroup?.defaultPriorityLevelId ??
        lane?.defaultPriorityLevelId ??
        null,
      defaultAssigneeId:
        subGroup?.defaultAssigneeId ??
        lane?.defaultAssigneeId ??
        this.defaultAssigneeId(),
      defaultProjectId:
        subGroup?.defaultProjectId ?? lane?.defaultProjectId ?? null,
      defaultSprintId:
        subGroup?.defaultSprintId ?? lane?.defaultSprintId ?? null,
      defaultTeamId: subGroup?.defaultTeamId ?? lane?.defaultTeamId ?? null,
    });
    this.newIssueDialog().open();
  }

  readonly isPending = computed(
    () =>
      this.workspaceId() === undefined ||
      this.statusQuery.isPending() ||
      this.priorityLevelsQuery.isPending() ||
      this.membersQuery.isPending() ||
      this.lookups.isPending() ||
      this.summaryQuery.isPending(),
  );

  protected readonly skeletonLanes: (1 | 2)[][] = [
    [2, 2, 1],
    [2, 1],
    [1, 2, 2],
    [2],
    [1, 2],
  ];
  protected readonly skeletonCardLines: (1 | 2)[] = [2, 1, 2];
}
