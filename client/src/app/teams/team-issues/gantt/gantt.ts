import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectInfiniteQuery, injectQuery } from '@tanstack/angular-query';
import { injectQueries } from '@tanstack/angular-query';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCalendarOff, lucideChartGantt } from '@ng-icons/lucide';
import { params } from '@signality/core';
import { storage } from '@signality/core/browser/storage';
import { DateTime } from 'luxon';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import {
  CurrentUserQuery,
  IssueQuery,
  PriorityLevelQuery,
  ProjectQuery,
  SprintQuery,
  StatusQuery,
  TagQuery,
  UserQuery,
} from '@core/queries';
import { injectIssueRealtime } from '@core/realtime';
import { Issue, IssueFilter } from '@_shared/types';
import { EmptyState } from '@_shared/ui-widgets/empty-state/empty-state';
import { IssueGroupSummary } from '@_shared/ui-widgets/issue-group-summary/issue-group-summary';
import { IssueListEmpty } from '@_shared/ui-widgets/issue-list-empty/issue-list-empty';
import { IssueListError } from '@_shared/ui-widgets/issue-list-error/issue-list-error';
import { HlmToggleGroupImports } from '@_shared/ui/toggle-group/src';
import { UserAvatar } from '@_shared/ui-widgets/user-avatar/user-avatar';
import {
  buildIssueGroups,
  tellApartByTeam,
  colorChipMapping,
  colorMapping,
  IssueGroupingRefs,
  sortIssues,
} from '@_shared/utils';
import {
  GroupDecoration,
  groupDecoration,
} from '@_shared/utils/group-decoration';
import {
  DEFAULT_ISSUE_VIEW_SETTINGS,
  IssueGroupingOptionValue,
  IssueViewSettings,
} from '../team-issues-view-settings/issue-view-settings';
import { IssueListScope } from '@_shared/ui-widgets/issue-group-feed/issue-group-feed';
import {
  hasFailedWithoutData,
  LookupQuery,
  refetchFailed,
} from '../refetch-failed';

type GanttZoom = 'day' | 'week' | 'month';

type GanttRow = {
  key: string;
  issue: Issue;
  x: number;
  y: number;
  width: number;
  progress: number;
  progressColorClass: string;
  remainingColorClass: string;
  route: string[];
};

type GanttDisplayRow =
  | {
      kind: 'group';
      key: string;
      label: string;
      count: number;
      depth: 0 | 1;
      decoration: GanttGroupDecoration;
    }
  | {
      kind: 'issue';
      key: string;
      issue: Issue;
      depth: 0 | 1 | 2;
    };

export type GanttGroupDecoration = GroupDecoration;

type GanttTick = {
  key: string;
  x: number;
  label: string;
};

type GanttArrow = {
  key: string;
  path: string;
  label: string;
  labelX: number;
  labelY: number;
};

type GanttLayout = {
  displayRows: GanttDisplayRow[];
  rows: GanttRow[];
  ticks: GanttTick[];
  arrows: GanttArrow[];
  timelineWidth: number;
  bodyHeight: number;
  todayX: number | null;
};

const ROW_HEIGHT = 36;
const GANTT_OVERSCAN = 8;
const GANTT_FALLBACK_VIEWPORT_HEIGHT = 800;
const DEFAULT_ISSUE_COLUMN_WIDTH = 260;
const MIN_ISSUE_COLUMN_WIDTH = 180;
const MAX_ISSUE_COLUMN_WIDTH = 520;
const MIN_BAR_WIDTH = 5;
const MAX_GANTT_AUTO_DRAIN_ISSUES = 1000;

const ZOOM_CONFIG: Record<
  GanttZoom,
  { pxPerDay: number; paddingDays: number }
> = {
  day: { pxPerDay: 28, paddingDays: 7 },
  week: { pxPerDay: 10, paddingDays: 14 },
  month: { pxPerDay: 3.5, paddingDays: 31 },
};

@Component({
  selector: 'vel-gantt-group-decoration',
  imports: [NgIcon, UserAvatar],
  template: `
    @if (decoration(); as decoration) {
      @if (decoration.kind === 'icon') {
        <ng-icon
          class="shrink-0"
          size="0.875rem"
          [class]="decoration.colorClass"
          [svg]="decoration.icon"
        />
      } @else {
        <vel-user-avatar class="shrink-0" [user]="decoration.user" />
      }
    }
  `,
  host: { class: 'contents' },
})
export class GanttGroupDecorationView {
  readonly decoration = input.required<GanttGroupDecoration>();
}

@Component({
  selector: 'vel-gantt',
  imports: [
    RouterLink,
    HlmSkeletonImports,
    HlmToggleGroupImports,
    HlmButtonImports,
    EmptyState,
    GanttGroupDecorationView,
    IssueGroupSummary,
    IssueListEmpty,
    IssueListError,
    NgIcon,
  ],
  templateUrl: './gantt.html',
  styleUrl: './gantt.css',
  viewProviders: [provideIcons({ lucideCalendarOff, lucideChartGantt })],
})
export class Gantt {
  readonly settings = input<IssueViewSettings>(DEFAULT_ISSUE_VIEW_SETTINGS);
  readonly search = input('');
  readonly filters = input<IssueFilter[]>([]);
  readonly feedScope = input<IssueListScope | undefined>(undefined);
  readonly create = output<void>();
  readonly resetFilters = output<void>();

  protected readonly zoom = storage<GanttZoom>('velocity:gantt-zoom', 'week');
  protected readonly issueColumnWidth = storage<number>(
    'velocity:gantt-issue-column-width',
    DEFAULT_ISSUE_COLUMN_WIDTH,
    {
      mergeResolver: (storedValue) =>
        this.clampIssueColumnWidth(
          typeof storedValue === 'number'
            ? storedValue
            : DEFAULT_ISSUE_COLUMN_WIDTH,
        ),
    },
  );
  protected readonly minIssueColumnWidth = MIN_ISSUE_COLUMN_WIDTH;
  protected readonly maxIssueColumnWidth = MAX_ISSUE_COLUMN_WIDTH;
  protected readonly rowHeight = ROW_HEIGHT;
  protected readonly ganttIcon = lucideChartGantt;
  protected readonly unscheduledIcon = lucideCalendarOff;
  protected readonly skeletonRows = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  protected readonly skeletonTicks = [0, 1, 2, 3, 4, 5, 6, 7];
  protected readonly skeletonBars = [
    { left: 4, width: 22 },
    { left: 12, width: 30 },
    { left: 20, width: 16 },
    { left: 8, width: 38 },
    { left: 34, width: 24 },
    { left: 28, width: 18 },
    { left: 42, width: 28 },
    { left: 36, width: 14 },
    { left: 52, width: 26 },
    { left: 46, width: 20 },
  ];

  private readonly issueQueryService = inject(IssueQuery);
  private readonly statusQueryService = inject(StatusQuery);
  private readonly priorityLevelQueryService = inject(PriorityLevelQuery);
  private readonly userQueryService = inject(UserQuery);
  private readonly projectQueryService = inject(ProjectQuery);
  private readonly sprintQueryService = inject(SprintQuery);
  private readonly tagQueryService = inject(TagQuery);
  private readonly currentUserQueryService = inject(CurrentUserQuery);
  private readonly realtimeIssues = injectIssueRealtime();
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly hostWidth = signal(0);
  private readonly scrollViewport =
    viewChild<ElementRef<HTMLElement>>('ganttScroll');
  private readonly unscheduledSummary = viewChild(IssueGroupSummary);
  // The viewport and zoom the timeline was last centred on today for, so a
  // refetch or a resize never drags the view back while someone is reading.
  private centred: { viewport: HTMLElement; zoom: GanttZoom } | null = null;
  private readonly scrollTop = signal(0);
  private readonly viewportHeight = signal(0);
  private resizeState: {
    pointerId: number;
    startX: number;
    startWidth: number;
  } | null = null;

  private readonly routeParams = params<{ workspaceId: string }>();
  protected readonly workspaceId = computed(
    () => this.routeParams().workspaceId,
  );

  private readonly issueQuery = injectInfiniteQuery(() => {
    const feedScope = this.feedScope();
    const workspaceId = this.workspaceId() ?? '';
    const listParams = {
      filters: this.filters(),
      search: this.search(),
      sortField: this.settings().sortField,
      sortDirection: this.settings().sortDirection,
      viewMode: 'gantt',
      subGrouping: this.settings().subGrouping,
      scheduled: true,
    };

    if (!feedScope) {
      return {
        ...this.issueQueryService.teamIssuesPage(workspaceId, '', listParams),
        enabled: false,
      };
    }

    switch (feedScope.kind) {
      case 'team':
        return this.issueQueryService.teamIssuesPage(
          workspaceId,
          feedScope.teamId,
          listParams,
        );
      case 'project':
        return this.issueQueryService.projectIssuesPage(
          workspaceId,
          feedScope.projectId,
          listParams,
        );
      case 'me':
        return this.issueQueryService.myIssuesPage(workspaceId, listParams);
    }
  });

  private readonly loadedIssueCount = computed(
    () =>
      this.issueQuery
        .data()
        ?.pages.reduce((sum, page) => sum + page.items.length, 0) ?? 0,
  );

  protected readonly hasReachedAutoDrainCap = computed(
    () =>
      this.loadedIssueCount() >= MAX_GANTT_AUTO_DRAIN_ISSUES &&
      this.issueQuery.hasNextPage(),
  );

  private readonly drainNextPage = effect(() => {
    if (
      this.issueQuery.hasNextPage() &&
      !this.issueQuery.isFetchingNextPage() &&
      this.loadedIssueCount() < MAX_GANTT_AUTO_DRAIN_ISSUES
    ) {
      this.issueQuery.fetchNextPage();
    }
  });

  private readonly isDraining = computed(
    () =>
      !this.hasReachedAutoDrainCap() &&
      (this.issueQuery.hasNextPage() || this.issueQuery.isFetchingNextPage()),
  );

  protected readonly sourceIssues = computed<Issue[] | undefined>(() => {
    if (this.issueQuery.isPending()) return undefined;

    return this.issueQuery.data()?.pages.flatMap((page) => page.items) ?? [];
  });

  protected loadMoreGanttIssues() {
    if (
      this.issueQuery.hasNextPage() &&
      !this.issueQuery.isFetchingNextPage()
    ) {
      this.issueQuery.fetchNextPage();
    }
  }

  readonly statusQuery = injectQuery(() => ({
    ...this.statusQueryService.getWorkspaceStatuses(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  private readonly statuses = this.statusQuery.data;

  readonly priorityLevelsQuery = injectQuery(() => ({
    ...this.priorityLevelQueryService.getWorkspacePriorityLevels(
      this.workspaceId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined,
  }));
  private readonly priorityLevels = this.priorityLevelsQuery.data;

  readonly membersQuery = injectQuery(() => ({
    ...this.userQueryService.getWorkspaceMembers(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  private readonly members = this.membersQuery.data;

  readonly projectsQuery = injectQuery(() => ({
    ...this.projectQueryService.getWorkspaceProjects(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  // Only those of teams on the timeline, so that a name is told apart only
  // where two of them share it.
  private readonly projects = computed(() => {
    const shown = new Set(
      (this.sourceIssues() ?? []).map((issue) => issue.teamId),
    );

    return tellApartByTeam(
      (this.projectsQuery.data() ?? []).filter((project) =>
        shown.has(project.teamId),
      ),
      'name',
      this.teamsQuery.data() ?? [],
    );
  });

  readonly sprintQueries = injectQueries(() => ({
    queries: [
      ...new Set((this.sourceIssues() ?? []).map((issue) => issue.teamId)),
    ].map((teamId) => ({
      ...this.sprintQueryService.getTeamSprints(
        this.workspaceId() ?? '',
        teamId,
      ),
      enabled: this.workspaceId() !== undefined,
    })),
  }));
  private readonly sprints = computed(() =>
    tellApartByTeam(
      this.sprintQueries().flatMap((query) => query.data() ?? []),
      'title',
      this.teamsQuery.data() ?? [],
    ),
  );

  readonly tagsQuery = injectQuery(() => ({
    ...this.tagQueryService.getWorkspaceTags(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  private readonly tags = this.tagsQuery.data;

  private readonly teamsQuery = injectQuery(() => ({
    ...this.currentUserQueryService.getMyTeams(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));

  private readonly groupingRefs = computed<IssueGroupingRefs>(() => ({
    statuses: this.statuses() ?? [],
    priorityLevels: this.priorityLevels() ?? [],
    members: this.members() ?? [],
    projects: this.projects(),
    sprints: this.sprints(),
    everySprint: this.sprintQueries().every((query) => !!query.data()),
    tags: this.tags() ?? [],
    teams: this.teamsQuery.data() ?? [],
  }));

  protected readonly visibleIssues = computed(() => {
    const source = this.sourceIssues();
    if (!source) return [];

    const settings = this.settings();

    return sortIssues(source, settings.sortField, settings.sortDirection, {
      statuses: this.statuses() ?? [],
      priorityLevels: this.priorityLevels() ?? [],
      members: this.members() ?? [],
    }).filter((issue) => issue.startDate !== null || issue.dueDate !== null);
  });

  protected readonly layout = computed<GanttLayout>(() => {
    const issues = this.visibleIssues();
    if (issues.length === 0) {
      return {
        displayRows: [],
        rows: [],
        ticks: [],
        arrows: [],
        timelineWidth: 0,
        bodyHeight: 0,
        todayX: null,
      };
    }

    const displayRows = this.createDisplayRows(issues);
    const datedIssues = issues.map((issue) => {
      const start = DateTime.fromISO(issue.startDate ?? issue.dueDate!).startOf(
        'day',
      );
      const requestedEnd = DateTime.fromISO(
        issue.dueDate ?? issue.startDate!,
      ).startOf('day');
      const end = requestedEnd < start ? start : requestedEnd;
      return { issue, start, end };
    });
    const config = ZOOM_CONFIG[this.zoom()];
    const earliest = datedIssues.reduce(
      (current, item) => (item.start < current ? item.start : current),
      datedIssues[0].start,
    );
    const latest = datedIssues.reduce(
      (current, item) => (item.end > current ? item.end : current),
      datedIssues[0].end,
    );
    const rangeStart = earliest.minus({ days: config.paddingDays });
    const rangeEnd = latest.plus({ days: config.paddingDays });
    const totalDays = Math.ceil(rangeEnd.diff(rangeStart, 'days').days) + 1;
    const minimumTimelineWidth = Math.max(
      0,
      this.hostWidth() - this.issueColumnWidth(),
    );
    const pxPerDay = Math.max(
      config.pxPerDay,
      minimumTimelineWidth / totalDays,
    );
    const timelineWidth = Math.max(totalDays * pxPerDay, minimumTimelineWidth);
    const statusById = new Map(
      (this.statuses() ?? []).map((status) => [status.id, status]),
    );

    const datesByIssueId = new Map(
      datedIssues.map((item) => [item.issue.id, item]),
    );
    const rows: GanttRow[] = displayRows.flatMap((displayRow, index) => {
      if (displayRow.kind !== 'issue') return [];

      const { issue, start, end } = datesByIssueId.get(displayRow.issue.id)!;
      const statusColor =
        statusById.get(issue.statusId)?.color?.toLowerCase() ?? 'gray';
      return [
        {
          key: displayRow.key,
          issue,
          x: start.diff(rangeStart, 'days').days * pxPerDay,
          y: index * ROW_HEIGHT,
          width: Math.max(
            MIN_BAR_WIDTH,
            (end.diff(start, 'days').days + 1) * pxPerDay,
          ),
          progress: Math.min(100, Math.max(0, issue.donePercentage)),
          progressColorClass: colorMapping[statusColor] ?? colorMapping['gray'],
          remainingColorClass:
            colorChipMapping[statusColor] ?? colorChipMapping['gray'],
          route: [
            '/workspaces',
            issue.workspaceId,
            'teams',
            issue.teamId,
            'issues',
            issue.id,
          ],
        },
      ];
    });
    const rowsByIssueId = new Map<string, GanttRow[]>();
    for (const row of rows) {
      const issueRows = rowsByIssueId.get(row.issue.id) ?? [];
      issueRows.push(row);
      rowsByIssueId.set(row.issue.id, issueRows);
    }
    const arrows: GanttArrow[] = [];

    for (const source of rows) {
      for (const targetId of source.issue.blockingIssueIds) {
        const target = rowsByIssueId.get(targetId)?.[0];
        if (!target) continue;

        const startX = source.x + source.width;
        const startY = source.y + ROW_HEIGHT / 2;
        const endX = target.x - 2;
        const endY = target.y + ROW_HEIGHT / 2;
        const bend = Math.max(16, Math.abs(endX - startX) / 2);
        const control1X = startX + bend;
        const control2X = endX - bend;
        arrows.push({
          key: `${source.key}:${target.key}`,
          path: `M ${startX} ${startY} C ${control1X} ${startY}, ${control2X} ${endY}, ${endX} ${endY}`,
          label: 'Blocks',
          labelX: (startX + endX) / 2,
          labelY: (startY + endY) / 2 - 5,
        });
      }
    }

    const today = DateTime.now().startOf('day');
    const todayX =
      today >= rangeStart && today <= rangeEnd
        ? today.diff(rangeStart, 'days').days * pxPerDay
        : null;

    return {
      displayRows,
      rows,
      ticks: this.createTicks(rangeStart, rangeEnd, pxPerDay),
      arrows,
      timelineWidth,
      bodyHeight: displayRows.length * ROW_HEIGHT,
      todayX,
    };
  });

  private readonly visibleRange = computed<{ start: number; end: number }>(
    () => {
      const total = this.layout().displayRows.length;
      const height = this.viewportHeight() || GANTT_FALLBACK_VIEWPORT_HEIGHT;
      const top = this.scrollTop();
      const start = Math.max(0, Math.floor(top / ROW_HEIGHT) - GANTT_OVERSCAN);
      const end = Math.min(
        total,
        Math.ceil((top + height) / ROW_HEIGHT) + GANTT_OVERSCAN,
      );
      return { start, end };
    },
  );

  protected readonly visibleDisplayRows = computed<
    { row: GanttDisplayRow; index: number }[]
  >(() => {
    const { start, end } = this.visibleRange();
    const rows = this.layout().displayRows;
    const out: { row: GanttDisplayRow; index: number }[] = [];
    for (let index = start; index < end; index++) {
      out.push({ row: rows[index], index });
    }
    return out;
  });

  protected readonly visibleBars = computed<GanttRow[]>(() => {
    const { start, end } = this.visibleRange();
    const startY = start * ROW_HEIGHT;
    const endY = end * ROW_HEIGHT;
    return this.layout().rows.filter((row) => row.y >= startY && row.y < endY);
  });

  protected readonly isPending = computed(() => {
    const { grouping, subGrouping } = this.settings();
    const groupingFields = new Set([grouping, subGrouping]);

    return (
      this.sourceIssues() === undefined ||
      this.isDraining() ||
      this.statusQuery.isPending() ||
      this.priorityLevelsQuery.isPending() ||
      this.membersQuery.isPending() ||
      (groupingFields.has('tag') && this.tagsQuery.isPending()) ||
      (groupingFields.has('team') && this.teamsQuery.isPending()) ||
      (groupingFields.has('project') && this.projectsQuery.isPending()) ||
      (groupingFields.has('sprint') &&
        this.sprintQueries().some((query) => query.isPending()))
    );
  });

  // The lookups the bars and groups are drawn from. Without one of them the
  // timeline cannot be drawn, so a failure of any is a failure of the page.
  private readonly lookupQueries: LookupQuery[] = [
    this.statusQuery,
    this.priorityLevelsQuery,
    this.membersQuery,
  ];

  protected readonly hasLoadError = computed(
    () =>
      (this.issueQuery.isError() && this.issueQuery.data() === undefined) ||
      hasFailedWithoutData(this.lookupQueries),
  );

  protected readonly isRefreshing = computed(() =>
    this.issueQuery.isPlaceholderData(),
  );

  // Issues that match but have no start or due date are not on the timeline.
  // The summary counts every match, so the difference is what is left off. It
  // is only a count once every scheduled page has loaded.
  protected readonly unscheduledCount = computed(() => {
    const summary = this.unscheduledSummary();
    if (
      !summary ||
      summary.isPending() ||
      summary.hasError() ||
      summary.isPlaceholderData() ||
      this.isRefreshing() ||
      this.isPending() ||
      this.hasReachedAutoDrainCap()
    ) {
      return 0;
    }

    return Math.max(0, summary.total() - this.loadedIssueCount());
  });

  // True when we cannot say that nothing matches: the empty state then keeps
  // to the dates hint instead of claiming there are no issues.
  protected readonly mayHaveUnscheduledIssues = computed(() => {
    const summary = this.unscheduledSummary();

    return (
      !summary ||
      summary.isPending() ||
      summary.hasError() ||
      summary.total() > 0
    );
  });

  protected readonly filterCount = computed(() => this.filters().length);

  protected retry() {
    if (this.issueQuery.isError()) void this.issueQuery.refetch();
    refetchFailed(this.lookupQueries);
  }

  protected scrollToToday() {
    const viewport = this.scrollViewport()?.nativeElement;
    const todayX = this.layout().todayX;
    if (!viewport || todayX === null) return;

    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    this.centreTimelineOn(viewport, todayX, reduceMotion ? 'auto' : 'smooth');
  }

  private readonly centreOnToday = afterRenderEffect(() => {
    const viewport = this.scrollViewport()?.nativeElement;
    const zoom = this.zoom();
    if (!viewport || this.hostWidth() === 0) return;
    if (this.centred?.viewport === viewport && this.centred.zoom === zoom) {
      return;
    }

    this.centred = { viewport, zoom };
    const todayX = untracked(this.layout).todayX;
    if (todayX !== null) this.centreTimelineOn(viewport, todayX, 'auto');
  });

  private centreTimelineOn(
    viewport: HTMLElement,
    timelineX: number,
    behavior: ScrollBehavior,
  ) {
    // The issue column is sticky over the timeline's left edge, so the room
    // to centre in is what is to its right.
    const left =
      timelineX + (this.issueColumnWidth() - viewport.clientWidth) / 2;
    viewport.scrollTo({ left: Math.max(0, left), behavior });
  }

  constructor() {
    afterNextRender(() => {
      const updateWidth = () => {
        this.hostWidth.set(this.host.nativeElement.clientWidth);
      };
      const observer = new ResizeObserver(updateWidth);

      updateWidth();
      observer.observe(this.host.nativeElement);
      this.destroyRef.onDestroy(() => observer.disconnect());
    });

    afterRenderEffect((onCleanup) => {
      const viewport = this.scrollViewport()?.nativeElement;
      if (!viewport) return;

      const measure = () => this.viewportHeight.set(viewport.clientHeight);
      measure();
      const observer = new ResizeObserver(measure);
      observer.observe(viewport);
      onCleanup(() => observer.disconnect());
    });
  }

  protected onGanttScroll(event: Event) {
    const viewport = event.target as HTMLElement;
    this.scrollTop.set(viewport.scrollTop);
    this.viewportHeight.set(viewport.clientHeight);
  }

  protected selectZoom(value: GanttZoom | GanttZoom[] | null | undefined) {
    if (value && !Array.isArray(value)) this.zoom.set(value);
  }

  protected startColumnResize(event: PointerEvent) {
    event.preventDefault();
    const target = event.currentTarget as HTMLElement;
    target.setPointerCapture(event.pointerId);
    this.resizeState = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidth: this.issueColumnWidth(),
    };
  }

  protected resizeColumn(event: PointerEvent) {
    const state = this.resizeState;
    if (!state || state.pointerId !== event.pointerId) return;

    this.issueColumnWidth.set(
      this.clampIssueColumnWidth(
        state.startWidth + event.clientX - state.startX,
      ),
    );
  }

  protected finishColumnResize(event: PointerEvent) {
    if (this.resizeState?.pointerId !== event.pointerId) return;

    const target = event.currentTarget as HTMLElement;
    if (target.hasPointerCapture(event.pointerId)) {
      target.releasePointerCapture(event.pointerId);
    }
    this.resizeState = null;
  }

  protected resizeColumnWithKeyboard(event: KeyboardEvent) {
    const delta =
      event.key === 'ArrowLeft' ? -16 : event.key === 'ArrowRight' ? 16 : 0;
    if (delta === 0) return;

    event.preventDefault();
    this.issueColumnWidth.set(
      this.clampIssueColumnWidth(this.issueColumnWidth() + delta),
    );
  }

  protected issueColorClass(issue: Issue) {
    const status = (this.statuses() ?? []).find(
      (candidate) => candidate.id === issue.statusId,
    );
    return colorMapping[status?.color ?? 'gray'] ?? colorMapping['gray'];
  }

  private createDisplayRows(issues: Issue[]): GanttDisplayRow[] {
    const { grouping, subGrouping } = this.settings();
    if (grouping === 'none') {
      return issues.map((issue) => ({
        kind: 'issue',
        key: issue.id,
        issue,
        depth: 0,
      }));
    }

    const groups = buildIssueGroups(
      issues,
      grouping,
      subGrouping,
      this.groupingRefs(),
    );
    const rows: GanttDisplayRow[] = [];

    for (const group of groups) {
      const groupKey = `${group.grouping}:${group.id}`;
      rows.push({
        kind: 'group',
        key: groupKey,
        label: group.label,
        count: group.issues.length,
        depth: 0,
        decoration: this.createGroupDecoration(group.grouping, group.id),
      });

      if (group.children.length === 0) {
        rows.push(
          ...group.issues.map((issue) => ({
            kind: 'issue' as const,
            key: `${groupKey}:${issue.id}`,
            issue,
            depth: 1 as const,
          })),
        );
        continue;
      }

      for (const child of group.children) {
        const childKey = `${groupKey}/${child.grouping}:${child.id}`;
        rows.push({
          kind: 'group',
          key: childKey,
          label: child.label,
          count: child.issues.length,
          depth: 1,
          decoration: null,
        });
        rows.push(
          ...child.issues.map((issue) => ({
            kind: 'issue' as const,
            key: `${childKey}:${issue.id}`,
            issue,
            depth: 2 as const,
          })),
        );
      }
    }

    return rows;
  }

  private createGroupDecoration(
    grouping: IssueGroupingOptionValue,
    groupId: string,
  ): GanttGroupDecoration {
    return groupDecoration(grouping, groupId, this.groupingRefs());
  }

  private clampIssueColumnWidth(width: number) {
    return Math.min(
      MAX_ISSUE_COLUMN_WIDTH,
      Math.max(MIN_ISSUE_COLUMN_WIDTH, width),
    );
  }

  private createTicks(
    rangeStart: DateTime,
    rangeEnd: DateTime,
    pxPerDay: number,
  ): GanttTick[] {
    const zoom = this.zoom();
    let cursor =
      zoom === 'month'
        ? rangeStart.startOf('month')
        : zoom === 'week'
          ? rangeStart.startOf('week')
          : rangeStart;
    if (cursor < rangeStart) {
      cursor =
        zoom === 'month'
          ? cursor.plus({ months: 1 })
          : zoom === 'week'
            ? cursor.plus({ weeks: 1 })
            : cursor.plus({ days: 1 });
    }

    const ticks: GanttTick[] = [];
    while (cursor <= rangeEnd) {
      const label =
        zoom === 'month'
          ? cursor.toFormat('MMM yyyy')
          : zoom === 'week'
            ? cursor.toFormat('MMM d')
            : cursor.day === 1
              ? cursor.toFormat('MMM d')
              : cursor.toFormat('d');
      ticks.push({
        key: cursor.toISODate()!,
        x: cursor.diff(rangeStart, 'days').days * pxPerDay,
        label,
      });
      cursor =
        zoom === 'month'
          ? cursor.plus({ months: 1 })
          : zoom === 'week'
            ? cursor.plus({ weeks: 1 })
            : cursor.plus({ days: 1 });
    }
    return ticks;
  }
}
