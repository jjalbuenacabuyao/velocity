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
import { injectQuery } from '@tanstack/angular-query-experimental';
import {
  CdkFixedSizeVirtualScroll,
  CdkVirtualForOf,
  CdkVirtualScrollViewport,
} from '@angular/cdk/scrolling';
import { params } from '@signality/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronRight, lucideInbox, lucidePlus } from '@ng-icons/lucide';
import { DateTime } from 'luxon';
import { EmptyState } from '@_shared/ui-widgets/empty-state/empty-state';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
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
import { IssueFilter, Sprint } from '@_shared/types';
import { injectTeamPermissions } from '@core/permissions/team-permission';
import {
  getGroupOptionsFromCounts,
  GroupOption,
  groupingToFilterField,
  IssueGroupingRefs,
  withGroupFilter,
} from '@_shared/utils';
import {
  IssueColumnConfig,
  IssueColumnId,
  ISSUE_COLUMN_META,
} from '../../team-issues/team-issues-view-settings/issue-view-settings';
import { IssueTableRowCells } from '../../team-issues/issue-table/issue-table-row-cells';
import { ColumnResize } from '../../team-issues/issue-table/column-resize';
import {
  IssueListScope,
  IssueGroupFeed,
} from '@_shared/ui-widgets/issue-group-feed/issue-group-feed';
import { IssueGroupSummary } from '@_shared/ui-widgets/issue-group-summary/issue-group-summary';
import {
  buildVirtualIssueListRows,
  getVirtualIssueFeedKeysNearRange,
  IssueListFeedSnapshot,
  IssueListSubSummary,
  UNGROUPED_FEED_KEY,
  VirtualIssueListRow,
} from '../../team-issues/issue-group/issue-group-virtualization';
import { NewIssueDialog } from '../../../workspaces/new-issue-dialog/new-issue-dialog';
import { EditSprintDialog } from '../edit-sprint-dialog/edit-sprint-dialog';
import { DeleteSprintAlertDialog } from '../delete-sprint-alert-dialog/delete-sprint-alert-dialog';
import { SprintStatusCell } from '../sprint-status-cell/sprint-status-cell';
import {
  DEFAULT_SPRINT_VIEW_SETTINGS,
  SprintViewSettings,
} from '../team-sprints-view-settings/sprint-view-settings';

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

// Table variant of the sprints page: same server-paginated-per-sprint data as
// sprint-group, rendered as a resizable-column table. Mirrors issue-table —
// grouping fixed to 'sprint', a real <thead> for column resize, and a single
// div-based virtualized body for every sprint (no native <table> body — CDK's
// viewport can't live inside a <table>).
@Component({
  selector: 'vel-sprint-table',
  imports: [
    NgIcon,
    HlmButtonImports,
    HlmTableImports,
    HlmSkeletonImports,
    HlmTooltipImports,
    IssueTableRowCells,
    ColumnResize,
    EmptyState,
    NewIssueDialog,
    EditSprintDialog,
    DeleteSprintAlertDialog,
    SprintStatusCell,
    IssueGroupFeed,
    IssueGroupSummary,
    CdkVirtualScrollViewport,
    CdkFixedSizeVirtualScroll,
    CdkVirtualForOf,
  ],
  templateUrl: './sprint-table.html',
  styleUrl: './sprint-table.css',
  viewProviders: [provideIcons({ lucideChevronRight, lucideInbox, lucidePlus })],
})
export class SprintTable {
  readonly settings = input<SprintViewSettings>(DEFAULT_SPRINT_VIEW_SETTINGS);
  readonly search = input<string>('');
  readonly filters = input<IssueFilter[]>([]);

  readonly columnsChange = output<IssueColumnConfig[]>();

  private readonly statusQueryService = inject(StatusQuery);
  private readonly priorityLevelQueryService = inject(PriorityLevelQuery);
  private readonly userQueryService = inject(UserQuery);
  private readonly projectQueryService = inject(ProjectQuery);
  private readonly tagQueryService = inject(TagQuery);
  private readonly issueQueryService = inject(IssueQuery);
  private readonly sprintQueryService = inject(SprintQuery);

  private readonly permissions = injectTeamPermissions();
  protected readonly canManageSprints = this.permissions.canManageSprints;

  private readonly routeParams = params<{
    workspaceId: string;
    teamId: string;
  }>();
  readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly teamId = computed(() => this.routeParams().teamId);

  readonly feedScope = computed<IssueListScope>(() => ({
    kind: 'team',
    teamId: this.teamId() ?? '',
  }));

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
      this.teamId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined && this.teamId() !== undefined,
  }));
  readonly projects = this.projectsQuery.data;

  readonly tagsQuery = injectQuery(() => ({
    ...this.tagQueryService.getWorkspaceTags(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly tags = this.tagsQuery.data;

  readonly sprintQuery = injectQuery(() => ({
    ...this.sprintQueryService.getTeamSprints(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined && this.teamId() !== undefined,
  }));
  readonly sprints = this.sprintQuery.data;

  private readonly sortedSprints = computed(() =>
    this.sortSprints(this.sprints() ?? []),
  );

  readonly sprintsById = computed(
    () => new Map(this.sortedSprints().map((sprint) => [sprint.id, sprint])),
  );

  private readonly groupingRefs = computed<IssueGroupingRefs>(() => ({
    statuses: this.statuses() ?? [],
    priorityLevels: this.priorityLevels() ?? [],
    members: this.members() ?? [],
    projects: this.projects() ?? [],
    sprints: this.sortedSprints(),
    tags: this.tags() ?? [],
  }));

  private readonly summaryParams = computed<IssueSummaryQueryParams>(() => ({
    filters: this.filters(),
    search: '',
    groupBy: 'sprint',
  }));

  readonly summaryQuery = injectQuery(() => ({
    ...this.issueQueryService.teamIssuesSummary(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
      this.summaryParams(),
    ),
    enabled: this.workspaceId() !== undefined && this.teamId() !== undefined,
  }));

  readonly sprintGroupOptions = computed<GroupOption[]>(() => {
    const counts: Record<string, number> = {};
    for (const group of this.summaryQuery.data()?.groups ?? []) {
      counts[group.groupKey] = group.count;
    }

    let options = getGroupOptionsFromCounts(
      'sprint',
      this.groupingRefs(),
      counts,
      true,
    ).filter((option) => option.id !== 'none' || (option.count ?? 0) > 0);

    const term = this.search().trim().toLowerCase();
    if (term) {
      options = options.filter((option) =>
        option.label.toLowerCase().includes(term),
      );
    }

    return options;
  });

  readonly hasSubGrouping = computed(() => {
    const subGrouping = this.settings().subGrouping;
    return subGrouping !== 'none' && subGrouping !== 'sprint';
  });

  readonly subFilterField = computed(() =>
    groupingToFilterField(this.settings().subGrouping),
  );

  // Base filters + this sprint's own predicate — the scope for a sub-summary
  // and each sub-group feed within the sprint.
  subScopedFilters(group: GroupOption): IssueFilter[] {
    return withGroupFilter(this.filters(), 'sprint', group.id);
  }

  subOptionsFor(counts: Record<string, number>): GroupOption[] {
    return getGroupOptionsFromCounts(
      this.settings().subGrouping,
      this.groupingRefs(),
      counts,
    );
  }

  // Local working copy of the columns so resizes update widths immediately;
  // resets whenever the persisted settings change (reorder / visibility).
  readonly columns = linkedSignal(() => this.settings().tableColumns);
  readonly visibleColumns = computed(() =>
    this.columns().filter((column) => column.visible),
  );
  // The virtualized body abandons native <table> layout, so header and body are
  // sized to this shared total to keep their one horizontal scrollbar aligned.
  readonly totalColumnsWidth = computed(() =>
    this.visibleColumns().reduce((sum, column) => sum + column.width, 0),
  );

  private readonly feeds = viewChildren(IssueGroupFeed);
  private readonly summaries = viewChildren(IssueGroupSummary);
  private readonly viewport = viewChild(CdkVirtualScrollViewport);

  private readonly collapsed = signal<Set<string>>(new Set());
  readonly issueCreationDefaults = signal<IssueCreationDefaults>(
    EMPTY_ISSUE_CREATION_DEFAULTS,
  );
  private readonly newIssueDialog =
    viewChild.required<NewIssueDialog>('newIssueDialog');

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

  readonly virtualRows = computed(() =>
    buildVirtualIssueListRows({
      grouping: 'sprint',
      subGrouping: this.settings().subGrouping,
      groups: this.sprintGroupOptions(),
      feeds: this.feedSnapshots(),
      subSummaries: this.subSummaries(),
      collapsed: this.collapsed(),
    }),
  );

  readonly isWaitingForFeeds = computed(() => {
    if (this.hasSubGrouping()) return false;
    const expectedFeedCount = this.sprintGroupOptions().length;
    return expectedFeedCount > 0 && this.feeds().length < expectedFeedCount;
  });

  primaryCollapseKey(group: GroupOption): string {
    return `sprint:${group.id}`;
  }

  subCollapseKey(group: GroupOption, option: GroupOption): string {
    return `${this.primaryCollapseKey(group)}/${this.settings().subGrouping}:${option.id}`;
  }

  constructor() {
    // One viewport serves every sprint's feed, so paging is driven by which
    // buckets the rendered range is approaching rather than a per-feed sentinel.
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

  trackVirtualRow(_index: number, row: VirtualIssueListRow) {
    return row.key;
  }

  readonly isPending = computed(
    () =>
      this.workspaceId() === undefined ||
      this.teamId() === undefined ||
      this.statusQuery.isPending() ||
      this.priorityLevelsQuery.isPending() ||
      this.membersQuery.isPending() ||
      this.sprintQuery.isPending() ||
      this.summaryQuery.isPending(),
  );

  protected readonly skeletonRows = [0, 1, 2, 3, 4, 5];
  protected readonly feedSkeletonRows = [0, 1, 2];
  protected readonly inboxIcon = lucideInbox;

  sprintFor(group: GroupOption | null): Sprint | undefined {
    return group ? this.sprintsById().get(group.id) : undefined;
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

  formatDateRange(sprint: Sprint) {
    const format = (date: string) => DateTime.fromISO(date).toFormat('MMM d');

    if (sprint.startDate && sprint.endDate) {
      return `${format(sprint.startDate)} – ${format(sprint.endDate)}`;
    }
    if (sprint.startDate) return `From ${format(sprint.startDate)}`;
    if (sprint.endDate) return `Until ${format(sprint.endDate)}`;

    return '';
  }

  private sortSprints(sprints: Sprint[]): Sprint[] {
    return [...sprints].sort((a, b) => {
      if (a.startDate !== null && b.startDate !== null) {
        const diff =
          DateTime.fromISO(a.startDate).toMillis() -
          DateTime.fromISO(b.startDate).toMillis();
        if (diff !== 0) return diff;
      } else if (a.startDate !== null) {
        return -1;
      } else if (b.startDate !== null) {
        return 1;
      }

      return (
        DateTime.fromISO(a.createdAt).toMillis() -
        DateTime.fromISO(b.createdAt).toMillis()
      );
    });
  }
}
