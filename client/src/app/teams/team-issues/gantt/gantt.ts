import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { injectQueries } from '@tanstack/angular-query-experimental/inject-queries-experimental';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideChartGantt,
  lucideCircleDashed,
  lucideMinus,
} from '@ng-icons/lucide';
import { params } from '@signality/core';
import { storage } from '@signality/core/browser/storage';
import { DateTime } from 'luxon';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import {
  IssueQuery,
  PriorityLevelQuery,
  ProjectQuery,
  SprintQuery,
  StatusQuery,
  TagQuery,
  UserQuery,
} from '../../../libs/queries';
import { injectIssueRealtime } from '../../../libs/realtime';
import { Issue, IssueFilter, User } from '../../../libs/types';
import { EmptyState } from '../../../libs/ui/empty-state/empty-state';
import { HlmToggleGroupImports } from '../../../libs/ui/toggle-group/src';
import { UserAvatar } from '../../../libs/ui/user-avatar/user-avatar';
import {
  buildIssueGroups,
  colorChipMapping,
  colorMapping,
  colorTextMapping,
  filterIssues,
  IssueGroupingRefs,
  priorityLevelIconMapping,
  sortIssues,
  statusIconMapping,
} from '../../../libs/utils';
import {
  DEFAULT_ISSUE_VIEW_SETTINGS,
  IssueGroupingOptionValue,
  IssueViewSettings,
} from '../team-issues-view-settings/issue-view-settings';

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

export type GanttGroupDecoration =
  | {
      kind: 'icon';
      icon: string;
      colorClass: string;
    }
  | {
      kind: 'assignee';
      user: User;
    }
  | null;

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
const DEFAULT_ISSUE_COLUMN_WIDTH = 260;
const MIN_ISSUE_COLUMN_WIDTH = 180;
const MAX_ISSUE_COLUMN_WIDTH = 520;
const MIN_BAR_WIDTH = 5;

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
  changeDetection: ChangeDetectionStrategy.OnPush,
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
    EmptyState,
    GanttGroupDecorationView,
  ],
  templateUrl: './gantt.html',
  styleUrl: './gantt.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  viewProviders: [provideIcons({ lucideChartGantt })],
})
export class Gantt {
  readonly settings = input<IssueViewSettings>(DEFAULT_ISSUE_VIEW_SETTINGS);
  readonly search = input('');
  readonly filters = input<IssueFilter[]>([]);
  readonly issues = input<Issue[] | undefined>(undefined);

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

  private readonly issueQueryService = inject(IssueQuery);
  private readonly statusQueryService = inject(StatusQuery);
  private readonly priorityLevelQueryService = inject(PriorityLevelQuery);
  private readonly userQueryService = inject(UserQuery);
  private readonly projectQueryService = inject(ProjectQuery);
  private readonly sprintQueryService = inject(SprintQuery);
  private readonly tagQueryService = inject(TagQuery);
  private readonly realtimeIssues = injectIssueRealtime();
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly hostWidth = signal(0);
  private resizeState: {
    pointerId: number;
    startX: number;
    startWidth: number;
  } | null = null;

  private readonly routeParams = params<{
    workspaceId: string;
    teamId: string;
  }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly teamId = computed(() => this.routeParams().teamId);

  readonly issueQuery = injectQuery(() => ({
    ...this.issueQueryService.getTeamIssues(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
    enabled:
      this.issues() === undefined &&
      this.workspaceId() !== undefined &&
      this.teamId() !== undefined,
  }));
  private readonly teamIssues = this.issueQuery.data;
  protected readonly sourceIssues = computed(
    () => this.issues() ?? this.teamIssues(),
  );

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
  private readonly projects = this.projectsQuery.data;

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
    this.sprintQueries().flatMap((query) => query.data() ?? []),
  );

  readonly tagsQuery = injectQuery(() => ({
    ...this.tagQueryService.getWorkspaceTags(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  private readonly tags = this.tagsQuery.data;

  private readonly groupingRefs = computed<IssueGroupingRefs>(() => ({
    statuses: this.statuses() ?? [],
    priorityLevels: this.priorityLevels() ?? [],
    members: this.members() ?? [],
    projects: this.projects() ?? [],
    sprints: this.sprints() ?? [],
    tags: this.tags() ?? [],
  }));

  protected readonly visibleIssues = computed(() => {
    const source = this.sourceIssues();
    if (!source) return [];

    const filtered = filterIssues(source, this.filters());
    const searchTerm = this.search().trim().toLowerCase();
    const searched =
      searchTerm === ''
        ? filtered
        : filtered.filter(
            (issue) =>
              issue.title.toLowerCase().includes(searchTerm) ||
              issue.issueKey.toLowerCase().includes(searchTerm),
          );
    const settings = this.settings();

    return sortIssues(searched, settings.sortField, settings.sortDirection, {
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

  protected readonly isPending = computed(() => {
    const { grouping, subGrouping } = this.settings();
    const groupingFields = new Set([grouping, subGrouping]);

    return (
      this.sourceIssues() === undefined ||
      this.statusQuery.isPending() ||
      this.priorityLevelsQuery.isPending() ||
      this.membersQuery.isPending() ||
      (groupingFields.has('tag') && this.tagsQuery.isPending()) ||
      (groupingFields.has('project') && this.projectsQuery.isPending()) ||
      (groupingFields.has('sprint') &&
        this.sprintQueries().some((query) => query.isPending()))
    );
  });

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
    if (grouping === 'status') {
      const status = (this.statuses() ?? []).find(
        (candidate) => candidate.id === groupId,
      );
      if (!status) return null;

      return {
        kind: 'icon',
        icon: statusIconMapping[status.statusType] ?? lucideCircleDashed,
        colorClass:
          colorTextMapping[status.color.toLowerCase()] ??
          colorTextMapping['gray'],
      };
    }

    if (grouping === 'priority') {
      const priorityLevel = (this.priorityLevels() ?? []).find(
        (candidate) => candidate.id === groupId,
      );

      return {
        kind: 'icon',
        icon: priorityLevel
          ? (priorityLevelIconMapping[priorityLevel.icon] ?? lucideMinus)
          : lucideMinus,
        colorClass: priorityLevel
          ? (colorTextMapping[priorityLevel.color.toLowerCase()] ??
            colorTextMapping['gray'])
          : colorTextMapping['gray'],
      };
    }

    if (grouping === 'assignee') {
      const user = (this.members() ?? []).find(
        (candidate) => candidate.id === groupId,
      );
      return user ? { kind: 'assignee', user } : null;
    }

    return null;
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
