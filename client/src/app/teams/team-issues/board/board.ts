import {
  afterRenderEffect,
  Component,
  computed,
  inject,
  input,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from '@angular/core';
import {
  injectMutation,
  injectQuery,
} from '@tanstack/angular-query-experimental';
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
import { lucideInbox, lucidePlus } from '@ng-icons/lucide';
import { EmptyState } from '@_shared/ui-widgets/empty-state/empty-state';
import { matArrowDropDownOutline } from '@ng-icons/material-icons/outline';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import {
  IssueQuery,
  PriorityLevelQuery,
  ProjectQuery,
  SprintQuery,
  StatusQuery,
  TagQuery,
  UserQuery,
} from '@core/queries';
import { IssueSummaryQueryParams } from '@core/queries/issue-query';
import { IssueMutation } from '@core/mutations';
import { Issue, IssueFilter, UpdateIssueRequest } from '@_shared/types';
import {
  generateLexicographicalOrder,
  getGroupOptionsFromCounts,
  GroupOption,
  groupingToFilterField,
  IssueGroupingRefs,
  withGroupFilter,
} from '@_shared/utils';
import { NewIssueDialog } from '../../../workspaces/new-issue-dialog/new-issue-dialog';
import { IssueCard } from '../issue-card/issue-card';
import {
  DEFAULT_ISSUE_VIEW_SETTINGS,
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

type IssueCreationDefaults = {
  defaultStatusId: string | null;
  defaultPriorityLevelId: string | null;
  defaultAssigneeId: string | null;
  defaultProjectId: string | null;
  defaultSprintId: string | null;
};

const EMPTY_ISSUE_CREATION_DEFAULTS: IssueCreationDefaults = {
  defaultStatusId: null,
  defaultPriorityLevelId: null,
  defaultAssigneeId: null,
  defaultProjectId: null,
  defaultSprintId: null,
};

@Component({
  selector: 'vel-board',
  imports: [
    NgIcon,
    HlmButtonImports,
    HlmSkeletonImports,
    IssueCard,
    NewIssueDialog,
    EmptyState,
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
  viewProviders: [
    provideIcons({ lucidePlus, lucideInbox, matArrowDropDownOutline }),
  ],
})
export class Board {
  // Not .required(): summaryQuery's injectQuery factory below runs once
  // synchronously during construction, before Angular applies input
  // bindings — reading a required() input at that point throws NG0950.
  readonly feedScope = input<IssueListScope | undefined>(undefined);
  readonly settings = input<IssueViewSettings>(DEFAULT_ISSUE_VIEW_SETTINGS);
  readonly search = input<string>('');
  readonly filters = input<IssueFilter[]>([]);

  private readonly statusQueryService = inject(StatusQuery);
  private readonly priorityLevelQueryService = inject(PriorityLevelQuery);
  private readonly userQueryService = inject(UserQuery);
  private readonly projectQueryService = inject(ProjectQuery);
  private readonly sprintQueryService = inject(SprintQuery);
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

  readonly projectsQuery = injectQuery(() => ({
    ...this.projectQueryService.getTeamProjects(
      this.workspaceId() ?? '',
      this.scopedTeamId() ?? '',
    ),
    enabled:
      this.workspaceId() !== undefined && this.scopedTeamId() !== undefined,
  }));
  readonly projects = this.projectsQuery.data;

  readonly sprintsQuery = injectQuery(() => ({
    ...this.sprintQueryService.getTeamSprints(
      this.workspaceId() ?? '',
      this.scopedTeamId() ?? '',
    ),
    enabled:
      this.workspaceId() !== undefined && this.scopedTeamId() !== undefined,
  }));
  readonly sprints = this.sprintsQuery.data;

  readonly tagsQuery = injectQuery(() => ({
    ...this.tagQueryService.getWorkspaceTags(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly tags = this.tagsQuery.data;

  private readonly groupingRefs = computed<IssueGroupingRefs>(() => ({
    statuses: this.statuses() ?? [],
    priorityLevels: this.priorityLevels() ?? [],
    members: this.members() ?? [],
    projects: this.projects() ?? [],
    sprints: this.sprints() ?? [],
    tags: this.tags() ?? [],
  }));

  // Board always groups (falls back to 'status' when settings say 'none',
  // since a single ungrouped lane isn't a useful board) — matches the old
  // client-side board's behavior of still rendering one "Issues" lane.
  private readonly effectiveGrouping = computed(() => this.settings().grouping);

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

  // keepEmpty=true: every column (e.g. each status) shows even with no
  // cards, so a card can still be dragged there.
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

  // Base filters + this lane's own predicate — the scope a sub-summary and each
  // sub-group feed run within.
  subScopedFilters(lane: GroupOption): IssueFilter[] {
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

  // Feed snapshots keyed by feedKey: the lane id for a lane feed, or
  // `${laneId}/${subId}` for a sub-group feed.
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
    const collapsed = this.collapsedSubGroups();
    const feeds = this.feedSnapshotsByKey();
    const subSummaries = this.laneSubSummaries();
    const hasSubGrouping = this.hasSubGrouping();

    const map = new Map<string, BoardVirtualRow[]>();
    for (const lane of this.laneOptions()) {
      if (hasSubGrouping) {
        const subSummary = subSummaries.get(lane.id);
        const subFeeds = new Map<string, BoardLaneFeedSnapshot>();
        for (const option of subSummary?.options ?? []) {
          const feed = feeds.get(`${lane.id}/${option.id}`);
          if (feed) subFeeds.set(option.id, feed);
        }
        map.set(
          lane.id,
          buildBoardVirtualRows(
            lane,
            settings.grouping,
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
            settings.grouping,
            settings.subGrouping,
            collapsed,
            feeds.get(lane.id),
            undefined,
            new Map(),
          ),
        );
      }
    }
    return map;
  });

  virtualRowsFor(lane: GroupOption): BoardVirtualRow[] {
    return this.laneRows().get(lane.id) ?? [];
  }

  constructor() {
    // Each lane owns its own viewport; drive per-lane pagination off that
    // viewport's rendered range so the sub-group feed whose load-more row is in
    // view loads next (a single per-lane sentinel can't target the right
    // sub-feed). Viewports and lanes share DOM order (same @for).
    afterRenderEffect((onCleanup) => {
      const viewports = this.viewports();
      const lanes = this.laneOptions();
      const subscriptions = viewports.map((viewport, index) => {
        const lane = lanes[index];
        const loadNear = (range: { start: number; end: number }) => {
          if (!lane) return;
          this.loadLaneFeedsNearRange(
            untracked(() => this.virtualRowsFor(lane)),
            range,
          );
        };
        loadNear(viewport.getRenderedRange());
        return viewport.renderedRangeStream.subscribe(loadNear);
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

  // Within-column drag reorder only makes sense with the manual sort (it
  // writes `order`); other sorts keep cross-column drags (field changes) only.
  readonly isManualSort = computed(
    () => this.settings().sortField === 'manual',
  );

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
      this.settings().grouping,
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
        subGroup?.defaultAssigneeId ?? lane?.defaultAssigneeId ?? null,
      defaultProjectId:
        subGroup?.defaultProjectId ?? lane?.defaultProjectId ?? null,
      defaultSprintId:
        subGroup?.defaultSprintId ?? lane?.defaultSprintId ?? null,
    });
    this.newIssueDialog().open();
  }

  readonly isPending = computed(
    () =>
      this.workspaceId() === undefined ||
      this.statusQuery.isPending() ||
      this.priorityLevelsQuery.isPending() ||
      this.membersQuery.isPending() ||
      this.summaryQuery.isPending(),
  );

  protected readonly skeletonLanes = [0, 1, 2, 3];
  protected readonly skeletonCards = [0, 1, 2];
  protected readonly inboxIcon = lucideInbox;
}
