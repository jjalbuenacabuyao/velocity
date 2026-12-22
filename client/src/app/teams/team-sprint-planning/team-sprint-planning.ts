import {
  Component,
  computed,
  inject,
  signal,
  untracked,
  viewChild,
  viewChildren,
  input,
} from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { debounced } from '@signality/core';
import { storage } from '@signality/core/browser/storage';
import {
  injectMutation,
  injectQuery,
  QueryClient,
} from '@tanstack/angular-query';
import { CdkDrag, CdkDragDrop, CdkDropList } from '@angular/cdk/drag-drop';
import {
  CdkFixedSizeVirtualScroll,
  CdkVirtualForOf,
  CdkVirtualScrollViewport,
} from '@angular/cdk/scrolling';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowRightToLine,
  lucideChevronDown,
  lucideChevronRight,
  lucidePlus,
  lucideSearch,
} from '@ng-icons/lucide';
import { DateTime } from 'luxon';
import { toast } from '@spartan-ng/brain/sonner';
import { apiErrorMessage } from '@_shared/utils';
import {
  BrnComboboxAnchor,
  BrnComboboxPopoverTrigger,
  BrnComboboxTrigger,
} from '@spartan-ng/brain/combobox';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmProgressImports } from '@spartan-ng/helm/progress';
import { HlmResizableImports } from '@spartan-ng/helm/resizable';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import {
  IssueQuery,
  SprintQuery,
  SprintStatusQuery,
  StatusQuery,
  TeamQuery,
} from '@core/queries';
import { IssueSummaryQueryParams } from '@core/queries/issue-query';
import { injectIssueRealtime, injectSprintRealtime } from '@core/realtime';
import { IssueRepo } from '@core/api/issue-repo';
import { IssueMutation, SprintMutation } from '@core/mutations';
import { Issue, IssueFilter, Sprint, SprintStatusType } from '@_shared/types';
import { SprintStatusSelection } from '@_shared/ui-widgets/sprint-status-selection/sprint-status-selection';
import {
  BreakpointService,
  getGroupOptionsFromCounts,
  GroupOption,
} from '@_shared/utils';
import { CLOSED_STATUS_TYPES } from '@_shared/utils/issue-overdue';
import { SprintPlanningIssueRow } from './sprint-planning-issue-row/sprint-planning-issue-row';
import { SprintPlanningViewSettings } from './sprint-planning-view-settings/sprint-planning-view-settings';
import {
  DEFAULT_SPRINT_PLANNING_FIELDS,
  normalizeSprintPlanningFields,
} from './sprint-planning-field-config';
import { NewIssueDialog } from '../../workspaces/new-issue-dialog/new-issue-dialog';
import {
  IssueGroupFeed,
  IssueListScope,
} from '@_shared/ui-widgets/issue-group-feed/issue-group-feed';
import {
  buildVirtualIssueListRows,
  getVirtualIssueFeedKeysNearRange,
  IssueListFeedSnapshot,
  UNGROUPED_FEED_KEY,
  VirtualIssueListRow,
} from '../team-issues/issue-group/issue-group-virtualization';
import { injectPageTitle } from '@core/navigation/page-title';
import { injectTeamPermissions } from '@core/permissions/team-permission';
import { EditSprintDialog } from '../team-sprints/edit-sprint-dialog/edit-sprint-dialog';
import { injectRenderedRange } from '@_shared/ui-widgets/virtual-scroll-load-more/virtual-scroll-load-more';

const SPRINT_FEED_KEY = '__sprint';

const EMPTY_SUB_SUMMARIES = new Map<string, never>();
const NO_COLLAPSED = new Set<string>();

const VIRTUAL_LOAD_BUFFER = 15;

@Component({
  selector: 'vel-team-sprint-planning',
  imports: [
    NgIcon,
    RouterLink,
    RouterOutlet,
    HlmButtonImports,
    HlmInputGroupImports,
    HlmProgressImports,
    HlmResizableImports,
    HlmComboboxImports,
    HlmSkeletonImports,
    BrnComboboxAnchor,
    BrnComboboxPopoverTrigger,
    BrnComboboxTrigger,
    CdkDropList,
    CdkDrag,
    CdkVirtualScrollViewport,
    CdkFixedSizeVirtualScroll,
    CdkVirtualForOf,
    SprintPlanningIssueRow,
    SprintPlanningViewSettings,
    NewIssueDialog,
    EditSprintDialog,
    SprintStatusSelection,
    NgIcon,
    IssueGroupFeed,
  ],
  templateUrl: './team-sprint-planning.html',
  styleUrl: './team-sprint-planning.css',
  providers: [
    provideIcons({
      lucidePlus,
      lucideSearch,
      lucideChevronDown,
      lucideChevronRight,
      lucideArrowRightToLine,
    }),
  ],
  host: { class: 'flex h-full flex-col' },
})
export class TeamSprintPlanning {
  private readonly realtimeIssues = injectIssueRealtime();
  private readonly realtimeSprints = injectSprintRealtime();
  private readonly issueQueryService = inject(IssueQuery);
  private readonly sprintQueryService = inject(SprintQuery);
  private readonly sprintStatusQueryService = inject(SprintStatusQuery);
  private readonly statusQueryService = inject(StatusQuery);
  private readonly teamQueryService = inject(TeamQuery);
  private readonly issueRepo = inject(IssueRepo);
  private readonly sprintMutationService = inject(SprintMutation);
  private readonly issueMutationService = inject(IssueMutation);
  private readonly queryClient = inject(QueryClient);
  private readonly breakpoint = inject(BreakpointService);
  protected readonly isMobile = this.breakpoint.isMobile;
  protected readonly canManageSprints =
    injectTeamPermissions().canManageSprints;

  readonly workspaceId = input.required<string>();
  readonly teamId = input.required<string>();

  readonly search = signal('');
  readonly debouncedSearch = debounced(this.search, 300);

  readonly panelLayout = storage(
    'velocity:sprint-planning-panel-layout',
    [57, 43],
  );
  readonly fieldConfig = storage(
    'velocity:sprint-planning-fields',
    DEFAULT_SPRINT_PLANNING_FIELDS,
    { mergeResolver: (stored) => normalizeSprintPlanningFields(stored) },
  );

  readonly feedScope = computed<IssueListScope>(() => ({
    kind: 'team',
    teamId: this.teamId(),
  }));

  readonly sprintQuery = injectQuery(() => ({
    ...this.sprintQueryService.getTeamSprints(
      this.workspaceId(),
      this.teamId(),
    ),
  }));
  readonly sprints = this.sprintQuery.data;

  private readonly teamQuery = injectQuery(() => ({
    ...this.teamQueryService.getTeamById(this.workspaceId(), this.teamId()),
  }));
  private readonly team = this.teamQuery.data;

  private readonly syncPageTitle = injectPageTitle(() => {
    const team = this.team();

    return team && `${team.teamCode} | Sprint Planning`;
  });

  readonly sprintStatusQuery = injectQuery(() => ({
    ...this.sprintStatusQueryService.getWorkspaceSprintStatuses(
      this.workspaceId(),
    ),
  }));
  readonly sprintStatuses = this.sprintStatusQuery.data;

  readonly statusQuery = injectQuery(() => ({
    ...this.statusQueryService.getWorkspaceStatuses(this.workspaceId()),
  }));
  readonly statuses = this.statusQuery.data;

  readonly isPending = computed(
    () =>
      this.sprintQuery.isPending() ||
      this.sprintStatusQuery.isPending() ||
      this.statusQuery.isPending() ||
      this.backlogSummaryQuery.isPending(),
  );

  readonly selectedSprintId = signal<string | null>(null);

  readonly plannableSprints = computed<Sprint[]>(() => {
    const sprints = this.sprints();
    const statuses = this.sprintStatuses();
    if (!sprints || !statuses) return [];

    const plannableStatusRanks = new Map<string, number>(
      statuses
        .filter(
          (status) =>
            status.sprintStatusType === SprintStatusType.Active ||
            status.sprintStatusType === SprintStatusType.Planning ||
            status.sprintStatusType === SprintStatusType.Draft,
        )
        .map((status) => [status.id, status.sprintStatusType]),
    );

    return sprints
      .filter(
        (sprint) =>
          sprint.sprintStatusId !== null &&
          plannableStatusRanks.has(sprint.sprintStatusId),
      )
      .sort((a, b) => {
        const rankDiff =
          plannableStatusRanks.get(b.sprintStatusId!)! -
          plannableStatusRanks.get(a.sprintStatusId!)!;
        if (rankDiff !== 0) return rankDiff;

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
  });

  // Held while its dialog is open, so that saving a new status can't put another
  // sprint into the form.
  private readonly editingSprintId = signal<string | null>(null);

  readonly activeSprint = computed<Sprint | null>(() => {
    const editing = this.sprints()?.find(
      (sprint) => sprint.id === this.editingSprintId(),
    );
    if (editing) return editing;

    const plannable = this.plannableSprints();
    const selectedId = this.selectedSprintId();

    if (selectedId) {
      const selected = plannable.find((sprint) => sprint.id === selectedId);
      if (selected) return selected;
    }

    return plannable[0] ?? null;
  });

  readonly backlogBaseFilters = computed<IssueFilter[]>(() => [
    // Not 'none', which also takes in issues in other people's draft sprints.
    { field: 'sprint', operator: 'is', values: ['unplanned'] },
  ]);

  private readonly backlogSummaryParams = computed<IssueSummaryQueryParams>(
    () => ({
      filters: this.backlogBaseFilters(),
      search: this.debouncedSearch(),
      groupBy: 'status',
      subIssues: true,
    }),
  );

  readonly backlogSummaryQuery = injectQuery(() => ({
    ...this.issueQueryService.teamIssuesSummary(
      this.workspaceId(),
      this.teamId(),
      this.backlogSummaryParams(),
    ),
  }));

  // Done, cancelled and duplicate issues aren't left to plan.
  private readonly openStatuses = computed(() =>
    (this.statuses() ?? []).filter(
      (status) => !CLOSED_STATUS_TYPES.has(status.statusType),
    ),
  );

  readonly backlogGroupOptions = computed<GroupOption[]>(() => {
    const counts: Record<string, number> = {};
    for (const group of this.backlogSummaryQuery.data()?.groups ?? []) {
      counts[group.groupKey] = group.count;
    }

    return getGroupOptionsFromCounts(
      'status',
      { statuses: this.openStatuses(), priorityLevels: [], members: [] },
      counts,
    );
  });

  private readonly finishedSprints = computed<Sprint[]>(() => {
    const done = new Set(
      (this.sprintStatuses() ?? [])
        .filter((status) => status.sprintStatusType === SprintStatusType.Done)
        .map((status) => status.id),
    );

    return (this.sprints() ?? [])
      .filter((sprint) => done.has(sprint.sprintStatusId ?? ''))
      .sort((a, b) => (b.endDate ?? '').localeCompare(a.endDate ?? ''));
  });

  readonly carryOverFilters = computed<IssueFilter[]>(() => [
    {
      field: 'status',
      operator: 'is',
      values: this.openStatuses().map((status) => status.id),
    },
  ]);

  private readonly carryOverSummaryParams = computed<IssueSummaryQueryParams>(
    () => ({
      filters: [
        ...this.carryOverFilters(),
        {
          field: 'sprint',
          operator: 'is',
          values: this.finishedSprints().map((sprint) => sprint.id),
        },
      ],
      search: this.debouncedSearch(),
      groupBy: 'sprint',
      subIssues: true,
    }),
  );

  readonly carryOverSummaryQuery = injectQuery(() => ({
    ...this.issueQueryService.teamIssuesSummary(
      this.workspaceId(),
      this.teamId(),
      this.carryOverSummaryParams(),
    ),
    // A filter with no values lets everything through.
    enabled:
      this.finishedSprints().length > 0 && this.openStatuses().length > 0,
  }));

  // The unfinished issues of each finished sprint, listed above the backlog.
  readonly carryOverGroups = computed<GroupOption[]>(() => {
    const counts: Record<string, number> = {};
    for (const group of this.carryOverSummaryQuery.data()?.groups ?? []) {
      counts[group.groupKey] = group.count;
    }

    return getGroupOptionsFromCounts(
      'sprint',
      {
        statuses: [],
        priorityLevels: [],
        members: [],
        sprints: this.finishedSprints(),
      },
      counts,
    ).map((group) => ({ ...group, label: `Unfinished in ${group.label}` }));
  });

  readonly carryOverKeys = computed(
    () =>
      new Set(
        this.carryOverGroups().map((group) => this.carryOverCollapseKey(group)),
      ),
  );

  carryOverCollapseKey(group: GroupOption): string {
    return `sprint:${group.id}`;
  }

  backlogCollapseKey(status: GroupOption): string {
    return `status:${status.id}`;
  }

  private readonly collapsed = signal<Set<string>>(new Set());

  isCollapsed(key: string): boolean {
    return this.collapsed().has(key);
  }

  toggleCollapse(key: string): void {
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

  readonly backlogCount = computed(() =>
    this.backlogGroupOptions().reduce(
      (sum, option) => sum + (option.count ?? 0),
      0,
    ),
  );

  readonly sprintFilters = computed<IssueFilter[]>(() => {
    const active = this.activeSprint();
    return active
      ? [{ field: 'sprint', operator: 'is', values: [active.id] }]
      : [];
  });

  private readonly sprintSummaryParams = computed<IssueSummaryQueryParams>(
    () => ({
      filters: this.sprintFilters(),
      search: this.debouncedSearch(),
      groupBy: 'none',
      subIssues: true,
    }),
  );

  readonly sprintSummaryQuery = injectQuery(() => ({
    ...this.issueQueryService.teamIssuesSummary(
      this.workspaceId(),
      this.teamId(),
      this.sprintSummaryParams(),
    ),
    enabled: this.activeSprint() !== null,
  }));

  readonly sprintCount = computed(
    () => this.sprintSummaryQuery.data()?.total ?? 0,
  );

  private readonly feeds = viewChildren(IssueGroupFeed);
  private readonly backlogViewport =
    viewChild<CdkVirtualScrollViewport>('backlogViewport');
  private readonly sprintViewport =
    viewChild<CdkVirtualScrollViewport>('sprintViewport');

  private readonly feedsByKey = computed(() => {
    const feeds = new Map<string, IssueGroupFeed>();
    for (const feed of this.feeds()) {
      const key = feed.resolvedFeedKey();
      if (key) feeds.set(key, feed);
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

  readonly backlogRows = computed<VirtualIssueListRow[]>(() => [
    ...buildVirtualIssueListRows({
      grouping: 'sprint',
      subGrouping: 'none',
      groups: this.carryOverGroups(),
      feeds: this.feedSnapshots(),
      subSummaries: EMPTY_SUB_SUMMARIES,
      collapsed: this.collapsed(),
    }),
    ...buildVirtualIssueListRows({
      grouping: 'status',
      subGrouping: 'none',
      groups: this.backlogGroupOptions(),
      feeds: this.feedSnapshots(),
      subSummaries: EMPTY_SUB_SUMMARIES,
      collapsed: this.collapsed(),
    }),
  ]);

  readonly sprintRows = computed<VirtualIssueListRow[]>(() => {
    const sprintFeed = this.feedSnapshots().get(SPRINT_FEED_KEY);

    return buildVirtualIssueListRows({
      grouping: 'none',
      subGrouping: 'none',
      groups: [],
      feeds: sprintFeed
        ? new Map([[UNGROUPED_FEED_KEY, sprintFeed]])
        : new Map<string, IssueListFeedSnapshot>(),
      subSummaries: EMPTY_SUB_SUMMARIES,
      collapsed: NO_COLLAPSED,
    });
  });

  readonly sprintIsEmpty = computed(() => {
    const rows = this.sprintRows();
    return rows.length === 1 && rows[0].kind === 'empty';
  });

  trackVirtualRow(_index: number, row: VirtualIssueListRow) {
    return row.key;
  }

  constructor() {
    this.pageFeedsOnScroll(this.backlogViewport, this.backlogRows);
    this.pageFeedsOnScroll(this.sprintViewport, this.sprintRows);
  }

  private pageFeedsOnScroll(
    viewport: () => CdkVirtualScrollViewport | undefined,
    rows: () => VirtualIssueListRow[],
  ) {
    injectRenderedRange(viewport, (range) => {
      const feeds = untracked(this.feedsByKey);
      for (const feedKey of getVirtualIssueFeedKeysNearRange(
        untracked(rows),
        range,
        VIRTUAL_LOAD_BUFFER,
      )) {
        feeds.get(feedKey)?.loadMore();
      }
    });
  }

  readonly dateRangeLabel = computed(() => {
    const sprint = this.activeSprint();
    if (!sprint) return '';

    const format = (date: string) => DateTime.fromISO(date).toFormat('MMM d');

    if (sprint.startDate && sprint.endDate) {
      return `${format(sprint.startDate)} – ${format(sprint.endDate)}`;
    }
    if (sprint.startDate) return `From ${format(sprint.startDate)}`;
    if (sprint.endDate) return `Until ${format(sprint.endDate)}`;

    return '';
  });

  readonly timeElapsedPct = computed(() => {
    const sprint = this.activeSprint();
    if (!sprint?.startDate || !sprint.endDate) return 0;

    const start = DateTime.fromISO(sprint.startDate);
    const end = DateTime.fromISO(sprint.endDate);
    const total = end.diff(start).as('milliseconds');
    if (total <= 0) return 0;

    const elapsed = DateTime.now().diff(start).as('milliseconds');
    return Math.max(0, Math.min(100, Math.round((elapsed / total) * 100)));
  });

  // The search narrows what's listed, not what the sprint holds.
  private readonly sprintTotalsQuery = injectQuery(() => ({
    ...this.issueQueryService.teamIssuesSummary(
      this.workspaceId(),
      this.teamId(),
      { filters: this.sprintFilters(), search: '', groupBy: 'none' },
    ),
    enabled: this.activeSprint() !== null,
  }));

  readonly capacityUsed = computed(
    () => this.sprintTotalsQuery.data()?.storyPointsSum ?? 0,
  );

  readonly unestimatedCount = computed(
    () => this.sprintTotalsQuery.data()?.unestimated ?? 0,
  );

  readonly overCapacity = computed(() => {
    const capacity = this.activeSprint()?.capacity;

    return capacity ? Math.max(0, this.capacityUsed() - capacity) : 0;
  });

  readonly capacityLabel = computed(() => {
    const label = `${this.capacityUsed()} / ${this.activeSprint()?.capacity} pts`;

    return this.overCapacity() > 0
      ? `${label}, ${this.overCapacity()} over`
      : label;
  });

  protected readonly capacityValueLabel = (used: number, max: number) =>
    this.overCapacity() > 0
      ? `Over capacity by ${this.overCapacity()} points`
      : `${Math.round((used / max) * 100)}%`;

  readonly capacityPct = computed(() => {
    const sprint = this.activeSprint();
    if (!sprint?.capacity) return 0;

    return Math.max(
      0,
      Math.min(100, Math.round((this.capacityUsed() / sprint.capacity) * 100)),
    );
  });

  updateSearch(value: string) {
    this.search.set(value);
  }

  selectSprint(sprint: Sprint | null | undefined) {
    this.selectedSprintId.set(sprint?.id ?? null);
  }

  startEditing(sprintId: string) {
    this.selectedSprintId.set(sprintId);
    this.editingSprintId.set(sprintId);
  }

  stopEditing() {
    this.editingSprintId.set(null);
  }

  private readonly activeSprintId = computed(
    () => this.activeSprint()?.id ?? '',
  );

  readonly sprintStatusMutation = injectMutation(() => ({
    ...this.sprintMutationService.update(
      this.workspaceId(),
      this.teamId(),
      this.activeSprintId(),
    ),
  }));

  onSprintStatusChange(sprintStatusId: string) {
    const active = this.activeSprint();
    if (!active || active.sprintStatusId === sprintStatusId) return;

    this.sprintStatusMutation.mutate(
      { sprintStatusId },
      { onError: (error) => toast.error(apiErrorMessage(error)) },
    );
  }

  readonly carryOverMutation = injectMutation(() => ({
    ...this.issueMutationService.carryOver(this.workspaceId(), this.teamId()),
  }));

  carryOver(fromSprintId: string) {
    const target = this.activeSprint();
    if (!target || this.carryOverMutation.isPending()) return;

    this.carryOverMutation.mutate(
      {
        fromSprintId,
        toSprintId: target.id,
        filters: this.carryOverFilters(),
        search: this.debouncedSearch(),
      },
      {
        onSuccess: (moved) =>
          toast.success(
            `Moved ${moved} ${moved === 1 ? 'issue' : 'issues'} to ${target.title}`,
          ),
        onError: (error) => toast.error(apiErrorMessage(error)),
      },
    );
  }

  protected readonly sprintToString = (sprint: Sprint) => sprint.title;
  protected readonly isSprintEqual = (
    itemValue: Sprint,
    selectedValue: Sprint | null | undefined,
  ) => itemValue.id === selectedValue?.id;

  onDropToBacklog(event: CdkDragDrop<VirtualIssueListRow[]>) {
    this.handleDrop(event, null);
  }

  onDropToSprint(event: CdkDragDrop<VirtualIssueListRow[]>) {
    const active = this.activeSprint();
    if (!active) return;
    this.handleDrop(event, active.id);
  }

  private handleDrop(
    event: CdkDragDrop<VirtualIssueListRow[]>,
    targetSprintId: string | null,
  ) {
    if (event.previousContainer === event.container) return;

    const row = event.item.data as VirtualIssueListRow;
    if (row.kind !== 'issue') return;

    void this.moveIssue(row.issue, targetSprintId);
  }

  private async moveIssue(issue: Issue, sprintId: string | null) {
    if (issue.sprintId === sprintId) return;

    const workspaceId = this.workspaceId();
    if (!workspaceId) return;

    const issueKey = this.issueQueryService.keys.issue(issue.id);
    const previous = this.queryClient.getQueryData<Issue>(issueKey);
    this.queryClient.setQueryData<Issue>(issueKey, (current) =>
      current ? { ...current, sprintId } : current,
    );

    try {
      await this.issueRepo.updateIssue(workspaceId, issue.id, { sprintId });
    } catch {
      if (previous) this.queryClient.setQueryData(issueKey, previous);
    } finally {
      void this.queryClient.invalidateQueries({ queryKey: ['issue'] });
    }
  }
}
