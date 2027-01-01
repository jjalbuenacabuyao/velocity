import {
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
import { injectMutation, injectQuery } from '@tanstack/angular-query';
import { CdkDrag, CdkDragDrop, CdkDropList } from '@angular/cdk/drag-drop';
import {
  CdkFixedSizeVirtualScroll,
  CdkVirtualForOf,
  CdkVirtualScrollViewport,
} from '@angular/cdk/scrolling';
import { params } from '@signality/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronRight, lucidePlus } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { toast } from '@spartan-ng/brain/sonner';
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
import {
  DEFAULT_ISSUE_VIEW_SETTINGS,
  IssueColumnConfig,
  IssueColumnId,
  customColumnFieldId,
  IssueViewSettings,
} from '../team-issues-view-settings/issue-view-settings';
import { injectTableColumns } from '../team-issues-view-settings/inject-table-columns';
import { IssueBulkBar } from '../issue-bulk-bar/issue-bulk-bar';
import { IssueTableRowCells } from './issue-table-row-cells';
import { IssueTableRowSkeleton } from './issue-table-row-skeleton/issue-table-row-skeleton';
import { ColumnResize } from './column-resize';
import { GroupGlyph } from '@_shared/ui-widgets/group-glyph/group-glyph';
import { IssueListEmpty } from '@_shared/ui-widgets/issue-list-empty/issue-list-empty';
import { IssueListError } from '@_shared/ui-widgets/issue-list-error/issue-list-error';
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
import { refetchFailed } from '../refetch-failed';
import { injectGroupingLookups } from '../grouping-lookups';
import { injectIssueSelection } from '../issue-selection';
import { injectRenderedRange } from '@_shared/ui-widgets/virtual-scroll-load-more/virtual-scroll-load-more';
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

const VIRTUAL_LOAD_BUFFER = 15;

const CHECKBOX_COLUMN_WIDTH = 36;

@Component({
  selector: 'vel-issue-table',
  imports: [
    NgIcon,
    HlmButtonImports,
    HlmTableImports,
    HlmSkeletonImports,
    IssueBulkBar,
    IssueTableRowCells,
    ColumnResize,
    GroupGlyph,
    IssueListEmpty,
    IssueListError,
    IssueTableRowSkeleton,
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
  viewProviders: [provideIcons({ lucideChevronRight, lucidePlus })],
})
export class IssueTable {
  protected readonly dragStartDelay = TOUCH_DRAG_DELAY;

  readonly feedScope = input<IssueListScope | undefined>(undefined);
  readonly settings = input<IssueViewSettings>(DEFAULT_ISSUE_VIEW_SETTINGS);
  readonly search = input<string>('');
  readonly filters = input<IssueFilter[]>([]);
  readonly defaultAssigneeId = input<string | null>(null);
  readonly resetFilters = output<void>();

  readonly columnsChange = output<IssueColumnConfig[]>();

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

  readonly hasSubGrouping = computed(() => {
    const { grouping, subGrouping } = this.settings();
    return subGrouping !== 'none' && subGrouping !== grouping;
  });

  private readonly tableColumns = injectTableColumns(
    () => this.settings().tableColumns,
  );
  readonly columns = linkedSignal(() => this.tableColumns.columns());
  readonly visibleColumns = computed(() =>
    this.columns().filter(
      ({ id, visible }) =>
        visible && (customColumnFieldId(id) === null || this.customField(id)),
    ),
  );
  protected readonly customField = this.tableColumns.customField;
  protected readonly columnLabel = this.tableColumns.label;
  protected readonly columnMinWidth = this.tableColumns.minWidth;
  readonly totalColumnsWidth = computed(() =>
    this.visibleColumns().reduce(
      (sum, column) => sum + column.width,
      CHECKBOX_COLUMN_WIDTH,
    ),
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

  protected readonly selection = injectIssueSelection(
    this.virtualRows,
    this.feedScope,
  );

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
      this.lookups.isPending() ||
      (this.settings().grouping !== 'none' && this.summaryQuery.isPending()),
  );

  protected readonly checkboxColumnWidth = CHECKBOX_COLUMN_WIDTH;
  protected readonly skeletonGroups = [0, 1, 2];
  protected readonly skeletonRows = [0, 1, 2];
  protected readonly skeletonFlatRows = [0, 1, 2, 3, 4, 5, 6, 7];
  protected readonly feedSkeletonRows = [0, 1, 2];

  readonly isManualSort = computed(
    () => this.settings().sortField === 'manual',
  );

  readonly hasLoadError = computed(
    () =>
      this.statusQuery.isError() ||
      this.priorityLevelsQuery.isError() ||
      this.membersQuery.isError() ||
      this.lookups.hasError() ||
      (this.settings().grouping !== 'none' && this.summaryQuery.isError()) ||
      this.feeds().some((feed) => feed.hasError()) ||
      this.summaries().some((summary) => summary.hasError()),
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

  constructor() {
    injectRenderedRange(this.viewport, (range) =>
      this.loadFeedsNearRange(
        untracked(() => this.virtualRows()),
        range,
      ),
    );
  }

  subScopedFilters(group: GroupOption): IssueQueryFilter[] {
    return withGroupFilter(this.filters(), this.groupFilterField()!, group.id);
  }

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

  openNewIssue(group: GroupOption | null, subGroup: GroupOption | null) {
    this.issueCreationDefaults.set({
      defaultStatusId:
        subGroup?.defaultStatusId ?? group?.defaultStatusId ?? null,
      defaultPriorityLevelId:
        subGroup?.defaultPriorityLevelId ??
        group?.defaultPriorityLevelId ??
        null,
      defaultAssigneeId:
        subGroup?.defaultAssigneeId ??
        group?.defaultAssigneeId ??
        this.defaultAssigneeId(),
      defaultProjectId:
        subGroup?.defaultProjectId ?? group?.defaultProjectId ?? null,
      defaultSprintId:
        subGroup?.defaultSprintId ?? group?.defaultSprintId ?? null,
      defaultTeamId: subGroup?.defaultTeamId ?? group?.defaultTeamId ?? null,
    });
    this.newIssueDialog().open();
  }

  trackVirtualRow(_index: number, row: VirtualIssueListRow) {
    return row.key;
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
