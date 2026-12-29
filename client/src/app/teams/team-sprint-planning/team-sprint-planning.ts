import {
  Component,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
  viewChild,
  viewChildren,
  input,
} from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { debounced, queryParams } from '@signality/core';
import { storage } from '@signality/core/browser/storage';
import { injectMutation, injectQuery } from '@tanstack/angular-query';
import {
  CdkDrag,
  CdkDragDrop,
  CdkDragPreview,
  CdkDropList,
} from '@angular/cdk/drag-drop';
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
  PriorityLevelQuery,
  ProjectQuery,
  SprintQuery,
  SprintStatusQuery,
  StatusQuery,
  TagQuery,
  TeamQuery,
  UserQuery,
} from '@core/queries';
import { IssueSummaryQueryParams } from '@core/queries/issue-query';
import { injectIssueRealtime, injectSprintRealtime } from '@core/realtime';
import { IssueMutation, SprintMutation } from '@core/mutations';
import {
  Issue,
  IssueChanges,
  IssueFilter,
  ISSUE_FILTER_FIELDS,
  NO_VALUE_FILTER_ID,
  Sprint,
  SprintStatusType,
  UpdateSprintRequest,
} from '@_shared/types';
import { GroupGlyph } from '@_shared/ui-widgets/group-glyph/group-glyph';
import { IssueFilterAddButton } from '@_shared/ui-widgets/issue-filter-bar/issue-filter-add-button/issue-filter-add-button';
import { IssueFilterBar } from '@_shared/ui-widgets/issue-filter-bar/issue-filter-bar';
import { SprintStatusSelection } from '@_shared/ui-widgets/sprint-status-selection/sprint-status-selection';
import {
  apiErrorMessage,
  areIssueFiltersEqual,
  BreakpointService,
  colorTextMapping,
  compareOrder,
  decodeIssueFilters,
  EMPTY_DEFAULTS,
  encodeIssueFilters,
  getGroupOptionsFromCounts,
  groupingToFilterField,
  GroupOption,
  IssueGroupingRefs,
  sprintStatusIconMapping,
} from '@_shared/utils';
import { CLOSED_STATUS_TYPES } from '@_shared/utils/issue-overdue';
import { TOUCH_DRAG_DELAY } from '@_shared/utils/touch-drag';
import { amount } from './amount';
import {
  FinishSprintDialog,
  SprintDestination,
} from './finish-sprint-dialog/finish-sprint-dialog';
import { PlanningPanelHeader } from './planning-panel-header/planning-panel-header';
import { SprintPlanningIssueRow } from './sprint-planning-issue-row/sprint-planning-issue-row';
import { SprintPlanningViewSettings } from './sprint-planning-view-settings/sprint-planning-view-settings';
import { readPlanningDrop } from './sprint-planning-drop';
import {
  DEFAULT_SPRINT_PLANNING_VIEW,
  normalizeSprintPlanningView,
  SprintPlanningGrouping,
} from './sprint-planning-view';
import { SprintWorkload } from './sprint-workload/sprint-workload';
import { StartSprintDialog } from './start-sprint-dialog/start-sprint-dialog';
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
  IssueListBucket,
  IssueListFeedSnapshot,
  UNGROUPED_FEED_KEY,
  VirtualIssueListRow,
} from '../team-issues/issue-group/issue-group-virtualization';
import { injectPageTitle } from '@core/navigation/page-title';
import { injectTeamPermissions } from '@core/permissions/team-permission';
import { EditSprintDialog } from '../team-sprints/edit-sprint-dialog/edit-sprint-dialog';
import { NewSprintPopover } from '../team-sprints/new-sprint-popover/new-sprint-popover';
import { SprintCapacityInput } from '../sprint/sprint-capacity-input/sprint-capacity-input';
import { injectRenderedRange } from '@_shared/ui-widgets/virtual-scroll-load-more/virtual-scroll-load-more';

const SPRINT_FEED_KEY = '__sprint';

const EMPTY_SUB_SUMMARIES = new Map<string, never>();
const NO_FEEDS = new Map<string, never>();
const NO_COLLAPSED = new Set<string>();

const VIRTUAL_LOAD_BUFFER = 15;

type SprintStatusChange = { sprintId: string; statusId: string };

type IssueListGrouping = SprintPlanningGrouping | 'sprint';

// The issues in other people's draft sprints. They're listed so that nobody
// wonders where they went, but moving them would empty a draft behind its
// owner's back.
const DRAFTED = 'drafted';
const DRAFTED_KEY = `sprint:${DRAFTED}`;

const isMovable = (row: VirtualIssueListRow) =>
  row.kind === 'issue' && row.bucket.key !== DRAFTED_KEY;

// An issue with several tags is listed once under each.
const issuesIn = (rows: VirtualIssueListRow[]): Issue[] => {
  const issues = new Map<string, Issue>();
  for (const row of rows) {
    if (row.kind === 'issue' && isMovable(row) && !issues.has(row.issue.id)) {
      issues.set(row.issue.id, row.issue);
    }
  }

  return [...issues.values()];
};

// The sprint in the URL is the one being planned, not a filter.
const FILTER_FIELDS = ISSUE_FILTER_FIELDS.filter((field) => field !== 'sprint');

// An issue dragged into a group takes on the group's value. A tag or a date
// can't be given that way.
const DRAGGABLE_GROUPINGS = new Set<SprintPlanningGrouping>([
  'none',
  'status',
  'priority',
  'assignee',
  'project',
]);

const hasValues = (issue: Issue, values: IssueChanges) =>
  Object.entries(values).every(
    ([field, value]) => issue[field as keyof IssueChanges] === value,
  );

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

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
    CdkDragPreview,
    CdkVirtualScrollViewport,
    CdkFixedSizeVirtualScroll,
    CdkVirtualForOf,
    SprintPlanningIssueRow,
    SprintPlanningViewSettings,
    NewIssueDialog,
    EditSprintDialog,
    NewSprintPopover,
    StartSprintDialog,
    FinishSprintDialog,
    PlanningPanelHeader,
    SprintStatusSelection,
    SprintCapacityInput,
    SprintWorkload,
    IssueFilterAddButton,
    IssueFilterBar,
    GroupGlyph,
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
  private readonly priorityLevelQueryService = inject(PriorityLevelQuery);
  private readonly projectQueryService = inject(ProjectQuery);
  private readonly tagQueryService = inject(TagQuery);
  private readonly userQueryService = inject(UserQuery);
  private readonly sprintMutationService = inject(SprintMutation);
  private readonly issueMutationService = inject(IssueMutation);
  private readonly breakpoint = inject(BreakpointService);
  private readonly router = inject(Router);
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
  readonly view = storage(
    'velocity:sprint-planning-view',
    DEFAULT_SPRINT_PLANNING_VIEW,
    { mergeResolver: (stored) => normalizeSprintPlanningView(stored) },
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
      this.statusQuery.isPending(),
  );

  private readonly urlParams =
    queryParams<Partial<Record<string, string | string[]>>>();
  private readonly selectedSprintId = linkedSignal(
    () => first(this.urlParams()['sprint']) ?? null,
  );

  protected readonly filterFields = FILTER_FIELDS;
  private readonly urlFilters = computed(() =>
    decodeIssueFilters(this.urlParams(), FILTER_FIELDS),
  );
  readonly filters = linkedSignal(() => this.urlFilters(), {
    equal: areIssueFiltersEqual,
  });

  private readonly keepFiltersInUrl = effect(() => {
    if (!areIssueFiltersEqual(this.filters(), untracked(this.urlFilters))) {
      untracked(() => this.writeUrl(true));
    }
  });

  // Writes the filters and the sprint together: a navigation drops one that is
  // still under way, and with it whatever only that one would have written.
  private writeUrl(replaceUrl: boolean) {
    void this.router.navigate([], {
      queryParams: {
        ...encodeIssueFilters(this.filters()),
        sprint: this.selectedSprintId(),
      },
      queryParamsHandling: 'merge',
      replaceUrl,
    });
  }

  private readonly sprintStatusTypes = computed(
    () =>
      new Map(
        (this.sprintStatuses() ?? []).map((status) => [
          status.id,
          status.sprintStatusType,
        ]),
      ),
  );

  private stageOf(sprint: Sprint | null): SprintStatusType | undefined {
    return this.sprintStatusTypes().get(sprint?.sprintStatusId ?? '');
  }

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

    // The one to plan is the next sprint, not the one that's under way.
    return (
      plannable.find((sprint) => sprint.id === selectedId) ??
      plannable.find(
        (sprint) => this.stageOf(sprint) !== SprintStatusType.Active,
      ) ??
      plannable[0] ??
      null
    );
  });

  // So that a reload or a shared link shows the same sprint, even once another
  // one is next.
  private readonly keepSprintInUrl = effect(() => {
    const sprint = this.activeSprint();
    const selectedId = this.selectedSprintId();
    if (!sprint || sprint.id === selectedId) return;
    // A linked sprint can be newer than the cached list.
    if (selectedId && this.sprintQuery.isFetching()) return;

    this.showSprint(sprint.id, true);
  });

  private showSprint(sprintId: string, replaceUrl = false) {
    this.selectedSprintId.set(sprintId);
    untracked(() => this.writeUrl(replaceUrl));
  }

  // Done, cancelled and duplicate issues aren't left to plan.
  private readonly openStatuses = computed(() => {
    const chosen = this.filters().find((filter) => filter.field === 'status');

    return (this.statuses() ?? []).filter(
      (status) =>
        !CLOSED_STATUS_TYPES.has(status.statusType) &&
        (!chosen ||
          chosen.values.includes(status.id) === (chosen.operator === 'is')),
    );
  });

  // What the backlog, and whatever is listed with it, is narrowed to.
  protected readonly openFilters = computed<IssueFilter[]>(() => {
    const statusIds = this.openStatuses().map((status) => status.id);

    return [
      {
        field: 'status',
        operator: 'is',
        // A filter with no values lets everything through.
        values: statusIds.length > 0 ? statusIds : [NO_VALUE_FILTER_ID],
      },
      ...this.filters().filter((filter) => filter.field !== 'status'),
    ];
  });

  protected readonly isNarrowed = computed(
    () => this.debouncedSearch().trim() !== '' || this.filters().length > 0,
  );

  protected readonly clearLabel = computed(() => {
    if (this.filters().length === 0) return 'Clear search';

    return this.search().trim() === ''
      ? 'Clear filters'
      : 'Clear search and filters';
  });

  protected clearNarrowing() {
    this.search.set('');
    this.filters.set([]);
  }

  protected readonly backlogFilters = computed<IssueFilter[]>(() => [
    // Not 'none', which also takes in issues in other people's draft sprints.
    { field: 'sprint', operator: 'is', values: ['unplanned'] },
    ...this.openFilters(),
  ]);

  private readonly backlogSummaryQuery = injectQuery(() => ({
    ...this.issueQueryService.teamIssuesSummary(
      this.workspaceId(),
      this.teamId(),
      {
        filters: this.backlogFilters(),
        search: this.debouncedSearch(),
        groupBy: this.view().grouping,
        subIssues: true,
      },
    ),
    enabled: this.statuses() !== undefined,
  }));

  private readonly priorityLevelsQuery = injectQuery(() =>
    this.priorityLevelQueryService.getWorkspacePriorityLevels(
      this.workspaceId(),
    ),
  );
  private readonly membersQuery = injectQuery(() =>
    this.userQueryService.getWorkspaceMembers(this.workspaceId()),
  );
  private readonly projectsQuery = injectQuery(() => ({
    ...this.projectQueryService.getTeamProjects(
      this.workspaceId(),
      this.teamId(),
    ),
    enabled: this.view().grouping === 'project',
  }));
  private readonly tagsQuery = injectQuery(() => ({
    ...this.tagQueryService.getWorkspaceTags(this.workspaceId()),
    enabled: this.view().grouping === 'tag',
  }));

  protected readonly members = computed(() => this.membersQuery.data() ?? []);

  private readonly groupingRefs = computed<IssueGroupingRefs>(() => ({
    statuses: this.openStatuses(),
    priorityLevels: this.priorityLevelsQuery.data() ?? [],
    members: this.members(),
    projects: this.projectsQuery.data() ?? [],
    tags: this.tagsQuery.data() ?? [],
  }));

  private readonly isBacklogPending = computed(() => {
    if (this.backlogSummaryQuery.isPending()) return true;

    switch (this.view().grouping) {
      case 'priority':
        return this.priorityLevelsQuery.isPending();
      case 'assignee':
        return this.membersQuery.isPending();
      case 'project':
        return this.projectsQuery.isPending();
      case 'tag':
        return this.tagsQuery.isPending();
      default:
        return false;
    }
  });

  private readonly backlogCounts = computed(() => {
    const counts: Record<string, number> = {};
    for (const group of this.backlogSummaryQuery.data()?.groups ?? []) {
      counts[group.groupKey] = group.count;
    }

    return counts;
  });

  private readonly backlogGroups = computed<GroupOption[]>(() => {
    const { grouping } = this.view();
    if (grouping !== 'none') {
      return getGroupOptionsFromCounts(
        grouping,
        this.groupingRefs(),
        this.backlogCounts(),
      );
    }

    const count = this.backlogSummaryQuery.data()?.total ?? 0;

    return count > 0
      ? [
          {
            ...EMPTY_DEFAULTS,
            id: UNGROUPED_FEED_KEY,
            label: 'Not in a sprint',
            count,
          },
        ]
      : [];
  });

  // The groups to load. A status has its list even while that's empty, so that
  // an issue moved there shows before it's saved.
  protected readonly backlogLanes = computed<GroupOption[]>(() =>
    this.view().grouping === 'status'
      ? getGroupOptionsFromCounts(
          'status',
          this.groupingRefs(),
          this.backlogCounts(),
          true,
        )
      : this.backlogGroups(),
  );

  protected readonly backlogGroupField = computed(
    () => groupingToFilterField(this.view().grouping) ?? undefined,
  );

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

  private readonly carryOverSummaryParams = computed<IssueSummaryQueryParams>(
    () => ({
      filters: [
        ...this.openFilters(),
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
    enabled: this.finishedSprints().length > 0 && this.statuses() !== undefined,
  }));

  protected readonly draftedKey = DRAFTED_KEY;
  protected readonly isMovable = isMovable;

  private readonly draftedSummaryQuery = injectQuery(() => ({
    ...this.issueQueryService.teamIssuesSummary(
      this.workspaceId(),
      this.teamId(),
      {
        filters: [
          ...this.openFilters(),
          { field: 'sprint', operator: 'is', values: [DRAFTED] },
        ],
        search: this.debouncedSearch(),
        groupBy: 'none',
        subIssues: true,
      },
    ),
    enabled: this.statuses() !== undefined,
  }));

  protected readonly draftedGroups = computed<GroupOption[]>(() => {
    const count = this.draftedSummaryQuery.data()?.total ?? 0;

    return count > 0
      ? [
          {
            ...EMPTY_DEFAULTS,
            id: DRAFTED,
            label: 'In a teammate’s draft sprint',
            count,
          },
        ]
      : [];
  });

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

  protected backlogCollapseKey(group: GroupOption): string {
    const { grouping } = this.view();

    return grouping === 'none' ? UNGROUPED_FEED_KEY : `${grouping}:${group.id}`;
  }

  protected groupingOf(bucket: IssueListBucket) {
    return bucket.key === DRAFTED_KEY || this.carryOverKeys().has(bucket.key)
      ? 'sprint'
      : this.view().grouping;
  }

  private readonly collapsed = signal<Set<string>>(new Set([DRAFTED_KEY]));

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

  readonly backlogCount = computed(
    () =>
      (this.backlogSummaryQuery.data()?.total ?? 0) +
      (this.carryOverSummaryQuery.data()?.total ?? 0),
  );

  readonly sprintFilters = computed<IssueFilter[]>(() => {
    const active = this.activeSprint();
    return active
      ? [{ field: 'sprint', operator: 'is', values: [active.id] }]
      : [];
  });

  // Said when nothing in the backlog matches, since what was looked for may be
  // in the sprint already.
  private readonly sprintMatchesQuery = injectQuery(() => ({
    ...this.issueQueryService.teamIssuesSummary(
      this.workspaceId(),
      this.teamId(),
      {
        filters: [...this.filters(), ...this.sprintFilters()],
        search: this.debouncedSearch(),
        groupBy: 'none',
        subIssues: true,
      },
    ),
    enabled:
      this.activeSprint() !== null &&
      this.isNarrowed() &&
      this.backlogRows().length === 0,
  }));

  protected readonly sprintMatches = computed(() => {
    const count = this.sprintMatchesQuery.data()?.total ?? 0;
    if (count === 0) return null;

    return `${amount(count, 'matching issue')} ${count === 1 ? 'is' : 'are'} already in ${this.activeSprint()?.title}.`;
  });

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
    const counted = new Set(this.backlogGroups().map((group) => group.id));
    const snapshots = new Map<string, IssueListFeedSnapshot>();
    for (const [key, feed] of this.feedsByKey()) {
      const issues = feed.issues();
      // A group that a move has just made has its issue once that is saved.
      const isWaiting =
        counted.has(key) &&
        issues.length === 0 &&
        (feed.isFetching() || this.moveMutation.isPending());

      snapshots.set(key, {
        issues,
        isPending: feed.isPending() || isWaiting,
        isFetchingNextPage: feed.isFetchingNextPage(),
        hasNextPage: feed.hasNextPage(),
      });
    }
    return snapshots;
  });

  readonly backlogRows = computed<VirtualIssueListRow[]>(() => {
    if (this.isBacklogPending()) return this.buildRows('none', [], NO_FEEDS);

    const carriedOver = this.buildRows('sprint', this.carryOverGroups());
    const drafted = this.buildRows('sprint', this.draftedGroups());
    const own = this.ownBacklogRows();

    // On its own, the heading would only repeat the panel's.
    const isLone =
      carriedOver.length === 0 &&
      drafted.length === 0 &&
      this.backlogGroups().length === 1 &&
      ['none', 'status'].includes(this.view().grouping) &&
      !this.isCollapsed(this.backlogCollapseKey(this.backlogGroups()[0]));

    return [...carriedOver, ...(isLone ? own.slice(1) : own), ...drafted];
  });

  private ownBacklogRows(): VirtualIssueListRow[] {
    const { grouping } = this.view();
    const groups = this.backlogGroups();
    if (grouping !== 'none') return this.buildRows(grouping, groups);
    if (groups.length === 0) return [];

    const rows = this.buildRows('none', []);
    const bucket = { ...rows[0].bucket, group: groups[0] };

    return [
      { kind: 'group', key: `group:${bucket.key}`, bucket },
      ...(this.isCollapsed(bucket.key) ? [] : rows),
    ];
  }

  private buildRows(
    grouping: IssueListGrouping,
    groups: GroupOption[],
    feeds: ReadonlyMap<string, IssueListFeedSnapshot> = this.feedSnapshots(),
  ) {
    return buildVirtualIssueListRows({
      grouping,
      subGrouping: 'none',
      groups,
      feeds,
      subSummaries: EMPTY_SUB_SUMMARIES,
      collapsed: this.collapsed(),
    });
  }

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

  private dateRangeOf(sprint: Sprint): string {
    const format = (date: string) => DateTime.fromISO(date).toFormat('MMM d');

    if (sprint.startDate && sprint.endDate) {
      return `${format(sprint.startDate)} – ${format(sprint.endDate)}`;
    }
    if (sprint.startDate) return `From ${format(sprint.startDate)}`;
    if (sprint.endDate) return `Until ${format(sprint.endDate)}`;

    return '';
  }

  readonly dateRangeLabel = computed(() => {
    const sprint = this.activeSprint();

    return sprint ? this.dateRangeOf(sprint) : '';
  });

  // How long the sprint is or, once it has started, how long is left of it.
  protected readonly daysLabel = computed(() => {
    const sprint = this.activeSprint();
    if (!sprint?.endDate) return '';

    const end = DateTime.fromISO(sprint.endDate);
    const daysFrom = (start: DateTime) =>
      Math.round(end.diff(start, 'days').days);

    if (!this.isStarted()) {
      return sprint.startDate
        ? amount(daysFrom(DateTime.fromISO(sprint.startDate)) + 1, 'day')
        : '';
    }

    const left = daysFrom(DateTime.now().startOf('day'));
    if (left === 0) return 'Ends today';

    return left > 0
      ? `${amount(left, 'day')} left`
      : `Ended ${amount(-left, 'day')} ago`;
  });

  protected readonly sprintOptions = computed(() => {
    const statuses = new Map(
      (this.sprintStatuses() ?? []).map((status) => [status.id, status]),
    );

    return this.plannableSprints().map((sprint) => {
      const status = statuses.get(sprint.sprintStatusId ?? '');

      return {
        sprint,
        icon: status && sprintStatusIconMapping[status.sprintStatusType],
        colorClass: colorTextMapping[status?.color ?? 'gray'],
        details: [status?.name, this.dateRangeOf(sprint) || 'No dates']
          .filter(Boolean)
          .join(' · '),
      };
    });
  });

  private readonly sprintTotalsQuery = injectQuery(() => ({
    ...this.issueQueryService.teamIssuesSummary(
      this.workspaceId(),
      this.teamId(),
      {
        filters: this.sprintFilters(),
        search: '',
        groupBy: 'assignee',
        subIssues: true,
      },
    ),
    enabled: this.activeSprint() !== null,
  }));

  readonly sprintCount = computed(
    () => this.sprintTotalsQuery.data()?.total ?? 0,
  );

  protected readonly sprintLoads = computed(
    () => this.sprintTotalsQuery.data()?.groups ?? [],
  );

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
    if (sprint) this.showSprint(sprint.id);
  }

  onSprintCreated(sprint: Sprint) {
    if (sprint.teamId === this.teamId()) this.showSprint(sprint.id);
  }

  startEditing(sprintId: string) {
    this.editingSprintId.set(sprintId);
  }

  stopEditing() {
    this.editingSprintId.set(null);
  }

  private readonly activeSprintId = computed(
    () => this.activeSprint()?.id ?? '',
  );

  // The change each dialog asks about. Both are set while the active sprint is
  // finished to make way for the one to start.
  protected readonly starting = signal<SprintStatusChange | null>(null);
  protected readonly finishing = signal<SprintStatusChange | null>(null);

  private sprintOf(change: SprintStatusChange | null): Sprint | null {
    return (
      this.sprints()?.find((sprint) => sprint.id === change?.sprintId) ?? null
    );
  }

  protected readonly sprintToStart = computed(() =>
    this.finishing() ? null : this.sprintOf(this.starting()),
  );
  protected readonly sprintToFinish = computed(() =>
    this.sprintOf(this.finishing()),
  );

  // Shows the picked status until its dialog is answered, and the sprint's own
  // again if that's cancelled.
  protected readonly shownStatusId = computed(() => {
    const active = this.activeSprint();
    const change = [this.finishing(), this.starting()].find(
      (change) => change?.sprintId === active?.id,
    );

    return change?.statusId ?? active?.sprintStatusId ?? null;
  });

  private firstStatusId(stage: SprintStatusType): string | null {
    const statuses = (this.sprintStatuses() ?? [])
      .filter((status) => status.sprintStatusType === stage)
      .sort((a, b) => compareOrder(a.order, b.order));

    return statuses[0]?.id ?? null;
  }

  protected readonly isStarted = computed(
    () => this.stageOf(this.activeSprint()) === SprintStatusType.Active,
  );

  protected readonly nextStage = computed(() => {
    if (!this.canManageSprints()) return null;

    const statusId = this.firstStatusId(
      this.isStarted() ? SprintStatusType.Done : SprintStatusType.Active,
    );

    return (
      statusId && {
        statusId,
        label: this.isStarted() ? 'Finish sprint' : 'Start sprint',
      }
    );
  });

  protected readonly otherActiveSprint = computed(
    () =>
      this.plannableSprints().find(
        (sprint) =>
          sprint.id !== this.starting()?.sprintId &&
          this.stageOf(sprint) === SprintStatusType.Active,
      ) ?? null,
  );

  protected readonly startFacts = computed<string[]>(() => {
    const sprint = this.activeSprint();
    const totals = this.sprintTotalsQuery.data();
    if (!sprint || !totals) return [];

    const points = sprint.capacity
      ? `${this.capacityUsed()} of ${amount(sprint.capacity, 'point')}`
      : amount(this.capacityUsed(), 'point');
    const facts = [
      totals.total === 0
        ? 'No issues in it yet'
        : `${amount(totals.total, 'issue')}, ${points}`,
    ];

    if (this.overCapacity() > 0) {
      facts.push(`${amount(this.overCapacity(), 'point')} over capacity`);
    }
    if (this.unestimatedCount() > 0) {
      facts.push(`${amount(this.unestimatedCount(), 'issue')} not estimated`);
    }
    facts.push(this.dateRangeLabel() || 'No dates set');
    if (this.stageOf(sprint) === SprintStatusType.Draft) {
      facts.push('It’s a draft now, so your team will start to see it');
    }

    return facts;
  });

  protected readonly finishDestinations = computed<SprintDestination[]>(() =>
    this.plannableSprints()
      .filter((sprint) => sprint.id !== this.finishing()?.sprintId)
      .map((sprint) => ({
        id: sprint.id,
        title:
          this.stageOf(sprint) === SprintStatusType.Draft
            ? `${sprint.title} (draft)`
            : sprint.title,
      })),
  );

  protected readonly suggestedDestinationId = computed(
    () =>
      this.starting()?.sprintId ??
      this.plannableSprints().find(
        (sprint) =>
          sprint.id !== this.finishing()?.sprintId &&
          this.stageOf(sprint) === SprintStatusType.Planning,
      )?.id ??
      null,
  );

  protected finishOtherSprint() {
    const other = this.otherActiveSprint();
    const statusId = this.firstStatusId(SprintStatusType.Done);
    if (other && statusId) {
      this.finishing.set({ sprintId: other.id, statusId });
    }
  }

  protected onSprintFinished(movedTo: string | null) {
    this.finishing.set(null);
    if (movedTo && !this.starting()) this.showSprint(movedTo);
  }

  private readonly sprintMutation = injectMutation(() => ({
    ...this.sprintMutationService.update(
      this.workspaceId(),
      this.teamId(),
      this.activeSprintId(),
    ),
  }));

  onSprintStatusChange(sprintStatusId: string) {
    const active = this.activeSprint();
    if (!active || this.shownStatusId() === sprintStatusId) return;

    const change = { sprintId: active.id, statusId: sprintStatusId };
    const stage = this.sprintStatusTypes().get(sprintStatusId);

    if (stage !== this.stageOf(active)) {
      if (stage === SprintStatusType.Active) {
        this.starting.set(change);
        return;
      }
      if (stage === SprintStatusType.Done) {
        this.finishing.set(change);
        return;
      }
    }

    this.updateSprint({ sprintStatusId });
  }

  protected updateSprint(
    req: Pick<UpdateSprintRequest, 'sprintStatusId' | 'capacity'>,
  ) {
    this.sprintMutation.mutate(req, {
      onError: (error) => toast.error(apiErrorMessage(error)),
    });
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
        filters: this.openFilters(),
        search: this.debouncedSearch(),
      },
      {
        onSuccess: (moved) =>
          toast.success(`Moved ${amount(moved, 'issue')} to ${target.title}`),
        onError: (error) => toast.error(apiErrorMessage(error)),
      },
    );
  }

  private readonly moveMutation = injectMutation(() => ({
    ...this.issueMutationService.move(this.workspaceId(), this.teamId()),
  }));

  protected readonly dragStartDelay = TOUCH_DRAG_DELAY;

  private readonly selectedIds = linkedSignal<string, ReadonlySet<string>>({
    source: this.activeSprintId,
    computation: () => new Set(),
  });
  private lastToggledId: string | null = null;

  protected readonly backlogSelection = computed(() =>
    issuesIn(this.backlogRows()).filter(({ id }) => this.selectedIds().has(id)),
  );
  protected readonly sprintSelection = computed(() =>
    issuesIn(this.sprintRows()).filter(({ id }) => this.selectedIds().has(id)),
  );

  protected isSelected(issue: Issue): boolean {
    return this.selectedIds().has(issue.id);
  }

  protected toggleSelected(
    issue: Issue,
    rows: VirtualIssueListRow[],
    toLastToggled: boolean,
  ) {
    const issues = issuesIn(rows);
    const start = issues.findIndex(({ id }) => id === this.lastToggledId);
    const end = issues.findIndex(({ id }) => id === issue.id);
    const toggled =
      toLastToggled && start !== -1
        ? issues.slice(Math.min(start, end), Math.max(start, end) + 1)
        : [issue];

    this.lastToggledId = issue.id;
    this.setSelected(toggled, !this.isSelected(issue));
  }

  protected setSelected(issues: Issue[], selected: boolean) {
    this.selectedIds.update((current) => {
      const next = new Set(current);
      for (const { id } of issues) {
        if (selected) next.add(id);
        else next.delete(id);
      }

      return next;
    });
  }

  // Dragging a selected issue takes the rest of the selection along.
  protected draggedWith(issue: Issue, selection: Issue[]): Issue[] {
    return selection.some(({ id }) => id === issue.id) ? selection : [issue];
  }

  protected readonly sprintToString = (sprint: Sprint) => sprint.title;
  protected readonly isSprintEqual = (
    itemValue: Sprint,
    selectedValue: Sprint | null | undefined,
  ) => itemValue.id === selectedValue?.id;

  protected onDropToSprint(event: CdkDragDrop<VirtualIssueListRow[]>) {
    const drop = this.readDrop(event, this.sprintRows(), this.sprintViewport());
    if (!drop) return;

    this.moveIssues(
      drop.issues,
      { sprintId: this.activeSprintId() },
      drop.orders,
    );
  }

  protected onDropToBacklog(event: CdkDragDrop<VirtualIssueListRow[]>) {
    const drop = this.readDrop(
      event,
      this.backlogRows(),
      this.backlogViewport(),
    );
    if (!drop) return;

    const { issues, bucket, orders } = drop;
    const values = this.valuesOf(bucket);
    const isManual = this.view().sortField === 'manual';

    // An issue taken out of the sprint goes to its own group, wherever it's let
    // go: dropping it there isn't asking to change its status or assignee.
    if (event.previousContainer !== event.container) {
      const isOwnGroup =
        values !== null && issues.every((issue) => hasValues(issue, values));

      this.moveIssues(
        issues,
        { sprintId: null },
        isManual && isOwnGroup ? orders : undefined,
      );
      return;
    }

    if (values) {
      if (!isManual && issues.every((issue) => hasValues(issue, values))) {
        toast.info('Switch sorting to Manual to rank issues.');
        return;
      }
      this.moveIssues(issues, values, isManual ? orders : undefined);
      return;
    }

    // Nothing can be dragged into the group, but its own issues can be ranked.
    const own = new Set(bucket.issues.map((issue) => issue.id));
    if (isManual && issues.every((issue) => own.has(issue.id))) {
      this.moveIssues(issues, {}, orders);
    }
  }

  // What an issue dragged into a group of the backlog takes on, or null if none
  // can be.
  private valuesOf(bucket: IssueListBucket): IssueChanges | null {
    if (
      this.groupingOf(bucket) === 'sprint' ||
      !DRAGGABLE_GROUPINGS.has(this.view().grouping)
    ) {
      return null;
    }
    const { statusId, priorityLevelId, assigneeId, projectId } =
      bucket.fieldUpdates;

    return {
      sprintId: null,
      ...(statusId !== undefined && { statusId }),
      ...(priorityLevelId !== undefined && { priorityLevelId }),
      ...(assigneeId !== undefined && { assigneeId }),
      ...(projectId !== undefined && { projectId }),
    };
  }

  private readDrop(
    event: CdkDragDrop<VirtualIssueListRow[]>,
    rows: VirtualIssueListRow[],
    viewport: CdkVirtualScrollViewport | undefined,
  ) {
    const row = event.item.data as VirtualIssueListRow;
    if (row.kind !== 'issue' || !viewport) return null;
    if (
      event.previousContainer === event.container &&
      event.previousIndex === event.currentIndex
    ) {
      return null;
    }

    const source = issuesIn(event.previousContainer.data).filter(({ id }) =>
      this.selectedIds().has(id),
    );
    const issues = this.draggedWith(row.issue, source);
    const { start, end } = viewport.getRenderedRange();
    const drop = readPlanningDrop(
      rows.slice(start, end),
      row.key,
      event.currentIndex,
      issues.map((issue) => issue.id),
    );

    return drop && { issues, ...drop };
  }

  protected moveIssues(
    issues: Issue[],
    values: IssueChanges,
    orders?: string[],
  ) {
    const changes: IssueChanges = Object.fromEntries(
      Object.entries(values).filter(([field, value]) =>
        issues.some((issue) => !hasValues(issue, { [field]: value })),
      ),
    );
    if (issues.length === 0) return;
    if (Object.keys(changes).length === 0 && !orders) return;

    if (changes.sprintId !== undefined) this.setSelected(issues, false);
    this.moveMutation.mutate({ issues, changes, orders });
  }
}
