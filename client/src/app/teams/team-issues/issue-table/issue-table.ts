import {
  afterRenderEffect,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from '@angular/core';
import {
  injectMutation,
  injectQuery,
} from '@tanstack/angular-query-experimental';
import { CdkDrag, CdkDragDrop, CdkDropList } from '@angular/cdk/drag-drop';
import {
  CdkFixedSizeVirtualScroll,
  CdkVirtualForOf,
  CdkVirtualScrollViewport,
} from '@angular/cdk/scrolling';
import { params } from '@signality/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronRight, lucideInbox, lucidePlus } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { toast } from '@spartan-ng/brain/sonner';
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
import { IssueFilter, UpdateIssueRequest } from '@_shared/types';
import {
  generateLexicographicalOrder,
  getGroupOptionsFromCounts,
  GroupOption,
  groupingToFilterField,
  IssueGroupingRefs,
  withGroupFilter,
} from '@_shared/utils';
import {
  DEFAULT_ISSUE_VIEW_SETTINGS,
  IssueColumnConfig,
  IssueColumnId,
  ISSUE_COLUMN_META,
  IssueViewSettings,
} from '../team-issues-view-settings/issue-view-settings';
import { IssueTableRowCells } from './issue-table-row-cells';
import { ColumnResize } from './column-resize';
import { EmptyState } from '@_shared/ui-widgets/empty-state/empty-state';
import { NewIssueDialog } from '../../../workspaces/new-issue-dialog/new-issue-dialog';
import {
  IssueGroupFeed,
  IssueListScope,
} from '@_shared/ui-widgets/issue-group-feed/issue-group-feed';
import { IssueGroupSummary } from '@_shared/ui-widgets/issue-group-summary/issue-group-summary';
import {
  buildVirtualIssueListRows,
  getVirtualIssueFeedKeysNearRange,
  IssueListFeedSnapshot,
  IssueListSubSummary,
  resolveVirtualIssueDrop,
  UNGROUPED_FEED_KEY,
  VirtualIssueListRow,
} from '../issue-group/issue-group-virtualization';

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

const VIRTUAL_LOAD_BUFFER = 15;

// Table renderer over the same flat row model the list view uses
// (`issue-group-virtualization.ts`): group headers, sub-group headers, issues
// and load-more slots are all rows of one array behind a single
// `cdk-virtual-scroll-viewport`. Only the <thead> stays a real <table> (it owns
// the column-resize handles); the body is div-based (`IssueTableRowCells`) with
// explicit per-column widths, since CDK's viewport wrapper elements are not
// valid <tbody>/<tr> children. Header and body share `totalColumnsWidth()` so
// the one horizontal scrollbar keeps them aligned.
@Component({
  selector: 'vel-issue-table',
  imports: [
    NgIcon,
    HlmButtonImports,
    HlmTableImports,
    HlmSkeletonImports,
    IssueTableRowCells,
    ColumnResize,
    EmptyState,
    NewIssueDialog,
    CdkDropList,
    CdkDrag,
    IssueGroupFeed,
    IssueGroupSummary,
    CdkVirtualScrollViewport,
    CdkFixedSizeVirtualScroll,
    CdkVirtualForOf,
  ],
  templateUrl: './issue-table.html',
  styleUrl: './issue-table.css',
  viewProviders: [
    provideIcons({ lucideChevronRight, lucideInbox, lucidePlus }),
  ],
})
export class IssueTable {
  // Not .required(): summaryQuery's injectQuery factory below runs once
  // synchronously during construction, before Angular applies input
  // bindings — reading a required() input at that point throws NG0950.
  // `undefined` doubles as "not ready yet" (summaryQuery stays disabled).
  readonly feedScope = input<IssueListScope | undefined>(undefined);
  readonly settings = input<IssueViewSettings>(DEFAULT_ISSUE_VIEW_SETTINGS);
  readonly search = input<string>('');
  readonly filters = input<IssueFilter[]>([]);

  readonly columnsChange = output<IssueColumnConfig[]>();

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

  private readonly summaryParams = computed<IssueSummaryQueryParams>(() => ({
    filters: this.filters(),
    search: this.search(),
    groupBy: this.settings().grouping,
  }));

  readonly summaryQuery = injectQuery(() => {
    const feedScope = this.feedScope();
    const workspaceId = this.workspaceId() ?? '';
    const summaryParams = this.summaryParams();
    const enabled =
      feedScope !== undefined &&
      this.workspaceId() !== undefined &&
      this.settings().grouping !== 'none';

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

  readonly groupOptions = computed<GroupOption[]>(() => {
    const grouping = this.settings().grouping;
    if (grouping === 'none') return [];

    const counts: Record<string, number> = {};
    for (const group of this.summaryQuery.data()?.groups ?? []) {
      counts[group.groupKey] = group.count;
    }

    return getGroupOptionsFromCounts(grouping, this.groupingRefs(), counts);
  });

  readonly groupFilterField = computed(() =>
    groupingToFilterField(this.settings().grouping),
  );

  readonly subFilterField = computed(() =>
    groupingToFilterField(this.settings().subGrouping),
  );

  // Sub-grouping is active only when a sub field is chosen and differs from the
  // primary field.
  readonly hasSubGrouping = computed(() => {
    const { grouping, subGrouping } = this.settings();
    return subGrouping !== 'none' && subGrouping !== grouping;
  });

  // Local working copy of the columns so resizes update widths immediately;
  // resets whenever the persisted settings change (reorder / visibility).
  readonly columns = linkedSignal(() => this.settings().tableColumns);
  readonly visibleColumns = computed(() =>
    this.columns().filter((column) => column.visible),
  );
  // The virtualized body abandons native <table> layout (see
  // issue-table-row-cells.ts), so header and body are sized to this shared
  // total explicitly to keep their one horizontal scrollbar in lockstep.
  readonly totalColumnsWidth = computed(() =>
    this.visibleColumns().reduce((sum, column) => sum + column.width, 0),
  );

  private readonly feeds = viewChildren(IssueGroupFeed);
  private readonly summaries = viewChildren(IssueGroupSummary);
  private readonly viewport = viewChild(CdkVirtualScrollViewport);
  private readonly newIssueDialog =
    viewChild.required<NewIssueDialog>('newIssueDialog');

  private readonly collapsed = signal<Set<string>>(new Set());
  readonly issueCreationDefaults = signal<IssueCreationDefaults>(
    EMPTY_ISSUE_CREATION_DEFAULTS,
  );

  private readonly feedsByKey = computed(() => {
    const feeds = new Map<string, IssueGroupFeed>();
    for (const feed of this.feeds()) {
      feeds.set(feed.resolvedFeedKey() ?? UNGROUPED_FEED_KEY, feed);
    }
    return feeds;
  });

  private readonly feedSnapshots = computed(() => {
    const snapshots = new Map<string, IssueListFeedSnapshot>();
    for (const [key, feed] of this.feedsByKey()) {
      snapshots.set(key, {
        issues: feed.issues(),
        isPending: feed.isPending(),
        isFetchingNextPage: feed.isFetchingNextPage(),
        hasNextPage: feed.hasNextPage(),
      });
    }
    return snapshots;
  });

  private readonly subSummaries = computed(() => {
    const map = new Map<string, IssueListSubSummary>();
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

  readonly virtualRows = computed(() => {
    const settings = this.settings();
    return buildVirtualIssueListRows({
      grouping: settings.grouping,
      subGrouping: settings.subGrouping,
      groups: this.groupOptions(),
      feeds: this.feedSnapshots(),
      subSummaries: this.subSummaries(),
      collapsed: this.collapsed(),
    });
  });

  readonly isWaitingForFeeds = computed(() => {
    if (this.hasSubGrouping()) return false;
    const expectedFeedCount =
      this.settings().grouping === 'none' ? 1 : this.groupOptions().length;
    return expectedFeedCount > 0 && this.feeds().length < expectedFeedCount;
  });

  readonly showsGlobalEmptyState = computed(() => {
    const rows = this.virtualRows();
    return (
      this.settings().grouping === 'none' &&
      rows.length === 1 &&
      rows[0].kind === 'empty'
    );
  });

  readonly isPending = computed(
    () =>
      this.workspaceId() === undefined ||
      this.statusQuery.isPending() ||
      this.priorityLevelsQuery.isPending() ||
      this.membersQuery.isPending() ||
      (this.settings().grouping !== 'none' && this.summaryQuery.isPending()),
  );

  protected readonly skeletonRows = [0, 1, 2, 3, 4, 5];
  protected readonly feedSkeletonRows = [0, 1, 2];
  protected readonly inboxIcon = lucideInbox;

  // Within-group drag reorder only applies with the manual sort (it writes
  // `order`); other sorts keep cross-group drags (field changes) only.
  readonly isManualSort = computed(
    () => this.settings().sortField === 'manual',
  );

  constructor() {
    // One viewport serves every feed, so paging is driven by which buckets the
    // rendered range is approaching rather than by a per-feed sentinel.
    afterRenderEffect((onCleanup) => {
      const viewport = this.viewport();
      if (!viewport) return;

      const loadNear = (range: { start: number; end: number }) =>
        this.loadFeedsNearRange(
          untracked(() => this.virtualRows()),
          range,
        );

      loadNear(viewport.getRenderedRange());
      const subscription = viewport.renderedRangeStream.subscribe(loadNear);
      onCleanup(() => subscription.unsubscribe());
    });
  }

  // Base filters + the primary group's own predicate — the scope a sub-summary
  // and each sub-group feed run within.
  subScopedFilters(group: GroupOption): IssueFilter[] {
    return withGroupFilter(this.filters(), this.groupFilterField()!, group.id);
  }

  // Sub-group options (ordered, with server counts) from one primary group's
  // sub-summary counts.
  subOptionsFor(counts: Record<string, number>): GroupOption[] {
    return getGroupOptionsFromCounts(
      this.settings().subGrouping,
      this.groupingRefs(),
      counts,
    );
  }

  primaryCollapseKey(group: GroupOption): string {
    return `${this.settings().grouping}:${group.id}`;
  }

  subCollapseKey(group: GroupOption, option: GroupOption): string {
    return `${this.primaryCollapseKey(group)}/${this.settings().subGrouping}:${option.id}`;
  }

  private readonly reorderMutation = injectMutation(() => ({
    ...this.issueMutationService.reorder(
      this.workspaceId() ?? '',
      this.scopedTeamId(),
    ),
  }));

  onDrop(event: CdkDragDrop<VirtualIssueListRow[]>) {
    const viewport = this.viewport();
    const draggedRow = event.item.data as VirtualIssueListRow;
    if (!viewport || draggedRow.kind !== 'issue') return;

    const range = viewport.getRenderedRange();
    const renderedRows = this.virtualRows().slice(range.start, range.end);
    const resolution = resolveVirtualIssueDrop(
      renderedRows,
      event.previousIndex,
      event.currentIndex,
      draggedRow,
    );
    if (!resolution) return;

    // Reordering within a bucket writes `order`, which only the Manual sort
    // respects — tell the user why nothing moved.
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

  openNewIssue(group: GroupOption | null, subGroup: GroupOption | null) {
    this.issueCreationDefaults.set({
      defaultStatusId:
        subGroup?.defaultStatusId ?? group?.defaultStatusId ?? null,
      defaultPriorityLevelId:
        subGroup?.defaultPriorityLevelId ??
        group?.defaultPriorityLevelId ??
        null,
      defaultAssigneeId:
        subGroup?.defaultAssigneeId ?? group?.defaultAssigneeId ?? null,
      defaultProjectId:
        subGroup?.defaultProjectId ?? group?.defaultProjectId ?? null,
      defaultSprintId:
        subGroup?.defaultSprintId ?? group?.defaultSprintId ?? null,
    });
    this.newIssueDialog().open();
  }

  trackVirtualRow(_index: number, row: VirtualIssueListRow) {
    return row.key;
  }

  columnLabel(id: IssueColumnId) {
    return ISSUE_COLUMN_META.get(id)?.label ?? id;
  }

  columnMinWidth(id: IssueColumnId) {
    return ISSUE_COLUMN_META.get(id)?.minWidth ?? 64;
  }

  isCollapsed(key: string) {
    return this.collapsed().has(key);
  }

  toggleCollapse(key: string) {
    this.collapsed.update((current) => {
      const next = new Set(current);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }

  resizeColumn(id: IssueColumnId, width: number) {
    this.columns.update((columns) =>
      columns.map((column) =>
        column.id === id ? { ...column, width } : column,
      ),
    );
  }

  persistColumn(id: IssueColumnId, width: number) {
    this.resizeColumn(id, width);
    this.columnsChange.emit(this.columns());
  }

  private loadFeedsNearRange(
    rows: VirtualIssueListRow[],
    range: { start: number; end: number },
  ) {
    const feeds = this.feedsByKey();
    for (const feedKey of getVirtualIssueFeedKeysNearRange(
      rows,
      range,
      VIRTUAL_LOAD_BUFFER,
    )) {
      feeds.get(feedKey)?.loadMore();
    }
  }
}
