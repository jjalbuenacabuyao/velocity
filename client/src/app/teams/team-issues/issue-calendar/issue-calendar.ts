import {
  afterRenderEffect,
  Component,
  computed,
  DOCUMENT,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import {
  injectInfiniteQuery,
  injectMutation,
  injectQuery,
} from '@tanstack/angular-query';
import {
  CalendarOptions,
  EventClickInfo,
  EventInput,
  FullCalendarComponent,
  FullCalendarModule,
  joinClassNames,
} from '@fullcalendar/angular';
import dayGridPlugin from '@fullcalendar/angular/daygrid';
import interactionPlugin from '@fullcalendar/angular/interaction';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideCalendarOff,
  lucideChevronLeft,
  lucideChevronRight,
  lucideClockAlert,
  lucideX,
} from '@ng-icons/lucide';
import { params, queryParams } from '@signality/core';
import { storage } from '@signality/core/browser/storage';
import { DateTime } from 'luxon';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { IssueMutation } from '@core/mutations';
import { injectCanEditIssue } from '@core/permissions/editable-issues';
import { IssueQuery, StatusQuery, UserQuery } from '@core/queries';
import { Issue, IssueFilter, UpdateIssueRequest } from '@_shared/types';
import { HlmToggleGroupImports } from '@_shared/ui/toggle-group/src';
import { IssueListScope } from '@_shared/ui-widgets/issue-group-feed/issue-group-feed';
import { IssueGroupSummary } from '@_shared/ui-widgets/issue-group-summary/issue-group-summary';
import { IssueListError } from '@_shared/ui-widgets/issue-list-error/issue-list-error';
import { UserAvatar } from '@_shared/ui-widgets/user-avatar/user-avatar';
import {
  CLOSED_STATUS_TYPES,
  isIssueOverdue,
} from '@_shared/utils/issue-overdue';
import {
  hasFailedWithoutData,
  LookupQuery,
  refetchFailed,
} from '../refetch-failed';
import {
  CalendarSpan,
  datesAfterMove,
  datesAfterResize,
  dayAfterStep,
  eventDates,
  readDay,
} from './calendar-dates';
import { UndatedIssues } from './undated-issues/undated-issues';

const MAX_ISSUES = 1000;

const VIEWS: Record<CalendarSpan, string> = {
  month: 'dayGridMonth',
  week: 'dayGridWeek',
};

const POPOVER_CLASS = 'issue-calendar-popover';
// That one, and the app's own popovers and menus.
const OPEN_POPOVER = `.${POPOVER_CLASS}, .cdk-overlay-pane:not(:has([role="tooltip"]))`;

const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring';

// Only a mouse has the hover that shows the strip to drag. On a touchscreen a
// long press selects the issue, which shows a dot at each end instead.
function resizeHandle(edge: string, isSelected: boolean) {
  return isSelected
    ? `absolute top-1/2 ${edge} -mt-1 size-2 rounded-full border border-foreground bg-background`
    : `absolute inset-y-0 ${edge} hidden w-2 group-hover:block`;
}

@Component({
  selector: 'vel-issue-calendar',
  imports: [
    FullCalendarModule,
    HlmButtonImports,
    HlmToggleGroupImports,
    HlmTooltipImports,
    IssueGroupSummary,
    IssueListError,
    NgIcon,
    UndatedIssues,
    UserAvatar,
  ],
  templateUrl: './issue-calendar.html',
  styleUrl: './issue-calendar.css',
  // FullCalendar's own elements are outside this component's template.
  encapsulation: ViewEncapsulation.None,
  viewProviders: [
    provideIcons({
      lucideCalendarOff,
      lucideChevronLeft,
      lucideChevronRight,
      lucideClockAlert,
      lucideX,
    }),
  ],
  host: {
    class: 'block min-w-0 overflow-hidden',
    '(pointerdown)': 'notePopover()',
  },
})
export class IssueCalendar {
  readonly search = input('');
  readonly filters = input<IssueFilter[]>([]);
  readonly feedScope = input.required<IssueListScope>();
  /** Asks for a new issue due on a day, YYYY-MM-DD. */
  readonly create = output<string>();

  private readonly issueQueryService = inject(IssueQuery);
  private readonly issueMutationService = inject(IssueMutation);
  private readonly statusQueryService = inject(StatusQuery);
  private readonly userQueryService = inject(UserQuery);
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly canEditIssue = injectCanEditIssue();

  private readonly calendar = viewChild.required(FullCalendarComponent);
  private readonly summary = viewChild.required(IssueGroupSummary);
  private readonly undatedIssues = viewChild(UndatedIssues);

  private readonly routeParams = params<{ workspaceId: string }>();
  protected readonly workspaceId = computed(
    () => this.routeParams().workspaceId ?? '',
  );

  protected readonly span = storage<CalendarSpan>(
    'velocity:calendar-span',
    'month',
    { mergeResolver: (stored) => (stored === 'week' ? 'week' : 'month') },
  );

  // Kept in the URL, so that coming back from an issue shows the same month.
  private readonly urlParams = queryParams<{ date?: string | string[] }>();
  private readonly urlDay = computed(() => readDay(this.urlParams().date));
  /** A day of the month or week on screen, or null for today's. */
  private readonly shownDay = linkedSignal(() => this.urlDay());

  // A press outside an open popover closes it. The same click on a day must not
  // ask for a new issue too.
  private closingPopover = false;

  protected readonly title = signal('');
  private readonly days = signal<{ from: string; to: string } | null>(null);

  private readonly issueQuery = injectInfiniteQuery(() => {
    const feedScope = this.feedScope();
    const days = this.days();
    const listParams = {
      filters: this.filters(),
      search: this.search(),
      // The most urgent first, which is their order on a day too.
      sortField: 'priority' as const,
      sortDirection: 'asc' as const,
      viewMode: 'calendar',
      subGrouping: 'none',
      limit: 100,
      within: days ?? undefined,
    };
    const enabled = days !== null;

    switch (feedScope.kind) {
      case 'team':
        return {
          ...this.issueQueryService.teamIssuesPage(
            this.workspaceId(),
            feedScope.teamId,
            listParams,
          ),
          enabled,
        };
      case 'project':
        return {
          ...this.issueQueryService.projectIssuesPage(
            this.workspaceId(),
            feedScope.projectId,
            listParams,
          ),
          enabled,
        };
      case 'me':
        return {
          ...this.issueQueryService.myIssuesPage(
            this.workspaceId(),
            listParams,
          ),
          enabled,
        };
    }
  });

  private readonly issues = computed(
    () => this.issueQuery.data()?.pages.flatMap((page) => page.items) ?? [],
  );

  private readonly loadNextPage = effect(() => {
    if (
      this.issueQuery.hasNextPage() &&
      !this.issueQuery.isFetching() &&
      !this.issueQuery.isError() &&
      this.issues().length < MAX_ISSUES
    ) {
      void this.issueQuery.fetchNextPage();
    }
  });

  private readonly statusQuery = injectQuery(() => ({
    ...this.statusQueryService.getWorkspaceStatuses(this.workspaceId()),
    enabled: this.workspaceId() !== '',
  }));
  private readonly lookupQueries: LookupQuery[] = [this.statusQuery];

  private readonly membersQuery = injectQuery(() => ({
    ...this.userQueryService.getWorkspaceMembers(this.workspaceId()),
    enabled: this.workspaceId() !== '',
  }));
  // My Issues are all the same person's.
  protected readonly assignees = computed(
    () =>
      new Map(
        this.feedScope().kind === 'me'
          ? []
          : this.membersQuery.data()?.map((member) => [member.id, member]),
      ),
  );

  protected readonly colors = computed(
    () =>
      new Map(
        this.statusQuery
          .data()
          ?.map(({ id, color }) => [
            id,
            `var(--color-${color}-500, var(--color-gray-500))`,
          ]),
      ),
  );

  protected readonly events = computed<EventInput[]>(() => {
    const statuses = this.statusQuery.data();
    if (!statuses) return [];

    const colors = this.colors();
    const assignees = this.assignees();
    const closed = new Set(
      statuses
        .filter(({ statusType }) => CLOSED_STATUS_TYPES.has(statusType))
        .map(({ id }) => id),
    );

    return this.issues()
      .filter((issue) => issue.startDate || issue.dueDate)
      .map((issue, position) => ({
        ...eventDates(issue),
        id: issue.id,
        allDay: true,
        title: `${issue.issueKey} ${issue.title}`,
        url: `/workspaces/${issue.workspaceId}/teams/${issue.teamId}/issues/${issue.id}`,
        editable: this.canEditIssue(issue),
        color: colors.get(issue.statusId),
        extendedProps: {
          issue,
          position,
          assignee: assignees.get(issue.assigneeId ?? ''),
          closed: closed.has(issue.statusId),
          overdue: isIssueOverdue(issue, statuses),
        },
      }));
  });

  protected readonly isRefreshing = computed(
    () => this.issueQuery.isPending() || this.issueQuery.isPlaceholderData(),
  );

  protected readonly isCapped = computed(
    () => this.issues().length >= MAX_ISSUES && this.issueQuery.hasNextPage(),
  );

  protected readonly hasLoadError = computed(
    () =>
      (this.issueQuery.isError() && this.issueQuery.data() === undefined) ||
      hasFailedWithoutData(this.lookupQueries),
  );

  protected readonly unscheduledCount = computed(() =>
    this.summary().unscheduled(),
  );
  protected readonly showsUndated = storage('velocity:calendar-undated', false);

  private readonly moveMutation = injectMutation(() => {
    const feedScope = this.feedScope();

    return this.issueMutationService.reorder(
      this.workspaceId(),
      feedScope.kind === 'team' ? feedScope.teamId : null,
    );
  });

  private readonly scheduleMutation = injectMutation(() =>
    this.issueMutationService.schedule(this.workspaceId()),
  );

  protected readonly options: CalendarOptions = {
    plugins: [dayGridPlugin, interactionPlugin],
    initialView: VIEWS[untracked(this.span)],
    initialDate: untracked(this.shownDay) ?? undefined,
    headerToolbar: false,
    height: '100%',
    // As in the Gantt chart and the "this week" filter.
    firstDay: 1,
    fixedWeekCount: false,
    dayMaxEvents: true,
    views: {
      dayGridWeek: {
        dayMaxEvents: false,
        titleFormat: { year: 'numeric', month: 'short', day: 'numeric' },
      },
    },
    eventOrder: 'start,-duration,position',
    eventResizableFromStart: true,

    datesSet: ({ startStr, endStr, view }) => {
      this.title.set(view.title);
      this.days.set({
        from: startStr.slice(0, 10),
        to: DateTime.fromISO(endStr.slice(0, 10))
          .minus({ days: 1 })
          .toISODate()!,
      });
    },
    dateClick: ({ dateStr }) => {
      if (!this.closingPopover) this.create.emit(dateStr);
    },
    drop: ({ dateStr, draggedEl }) => {
      const issue = this.undatedIssues()
        ?.issues()
        .find(({ id }) => id === draggedEl.dataset['issueId']);
      if (issue) this.scheduleMutation.mutate({ issue, dueDate: dateStr });
    },
    eventClick: (info) => this.openIssue(info),
    eventDrop: ({ event, oldEvent }) => {
      const issue: Issue = event.extendedProps['issue'];
      this.save(
        issue,
        datesAfterMove(issue, oldEvent.startStr, event.startStr),
      );
    },
    eventResize: ({ event }) => {
      const issue: Issue = event.extendedProps['issue'];
      this.save(issue, datesAfterResize(issue, event.startStr, event.endStr));
    },

    viewClass: 'border-b',
    tableHeaderClass: 'bg-background',
    dayHeaderRowClass: 'border',
    dayHeaderDividerClass: 'border-b',
    dayHeaderAlign: ({ inPopover }) => (inPopover ? 'start' : 'center'),
    dayHeaderClass: ({ inPopover }) =>
      inPopover ? '' : 'border border-transparent',
    dayHeaderInnerClass: ({ inPopover }) =>
      inPopover
        ? 'px-3 pt-2.5 pb-1 text-sm font-medium'
        : 'px-1 py-1.5 text-xs font-medium text-muted-foreground',
    dayRowClass: 'border',
    dayCellClass: ({ inPopover, isOther }) =>
      inPopover
        ? ''
        : joinClassNames(
            'cursor-pointer border hover:bg-muted/50',
            isOther && 'bg-muted/30',
          ),
    dayCellTopClass: 'flex justify-end p-1',
    dayCellTopInnerClass: ({ isToday, isOther }) =>
      joinClassNames(
        'flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs',
        isToday
          ? 'bg-primary font-medium text-primary-foreground'
          : isOther && 'text-muted-foreground',
      ),
    dayCellInnerClass: ({ inPopover }) => (inPopover ? 'px-2 pb-2' : ''),
    dayCellBottomClass: 'min-h-1',
    highlightClass: 'bg-foreground/10',

    eventClass: ({ event, isSelected, isDragging }) =>
      joinClassNames(
        event.extendedProps['closed']
          ? 'text-[color-mix(in_oklab,var(--muted-foreground)_85%,var(--foreground))]'
          : 'text-foreground',
        FOCUS_RING,
        isSelected && 'outline-2 outline-ring',
        isDragging && 'shadow-md',
      ),
    // Mixed into the background rather than see-through, which would let the
    // lines between the days show.
    rowEventClass: ({ event, isStart, isEnd }) =>
      joinClassNames(
        'group relative mb-0.5 border-y',
        event.extendedProps['closed']
          ? 'border-[color-mix(in_oklab,var(--fc-event-color)_20%,var(--background))] bg-[color-mix(in_oklab,var(--fc-event-color)_5%,var(--background))]'
          : 'border-[color-mix(in_oklab,var(--fc-event-color)_45%,var(--background))] bg-[color-mix(in_oklab,var(--fc-event-color)_18%,var(--background))]',
        isStart && 'ms-1 rounded-s-sm border-s',
        isEnd && 'me-1 rounded-e-sm border-e',
      ),
    rowEventInnerClass: 'min-w-0',
    rowEventBeforeClass: ({ isStartResizable, isSelected }) =>
      isStartResizable && resizeHandle('-start-1', isSelected),
    rowEventAfterClass: ({ isEndResizable, isSelected }) =>
      isEndResizable && resizeHandle('-end-1', isSelected),

    rowMoreLinkClass: joinClassNames(
      'mx-1 mb-0.5 rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground',
      FOCUS_RING,
    ),
    rowMoreLinkInnerClass: 'truncate px-1.5 text-xs leading-5',
    popoverClass: `${POPOVER_CLASS} z-50 w-64 rounded-lg border bg-popover text-sm text-popover-foreground shadow-md`,
    popoverCloseClass: joinClassNames(
      'absolute end-2 top-2 flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground',
      FOCUS_RING,
    ),
  };

  private readonly syncShownDates = afterRenderEffect(() => {
    const api = this.calendar().getApi();
    const view = VIEWS[this.span()];
    const day = this.shownDay() ?? DateTime.now().toISODate();

    untracked(() => api.changeView(view, day));
  });

  protected selectSpan(
    value: CalendarSpan | CalendarSpan[] | null | undefined,
  ) {
    if (value && !Array.isArray(value)) this.span.set(value);
  }

  protected step(step: 1 | -1) {
    this.show(dayAfterStep(this.shownDay(), this.span(), step));
  }

  protected show(day: string | null) {
    this.shownDay.set(day);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { date: day },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected notePopover() {
    this.closingPopover = !!this.document.querySelector(OPEN_POPOVER);
  }

  protected retry() {
    if (this.issueQuery.isError()) void this.issueQuery.refetch();
    refetchFailed(this.lookupQueries);
  }

  private openIssue({ event, jsEvent }: EventClickInfo) {
    // Left to the browser, which opens the link in a new tab or window.
    if (jsEvent.ctrlKey || jsEvent.metaKey || jsEvent.shiftKey) return;

    jsEvent.preventDefault();
    void this.router.navigateByUrl(event.url);
  }

  private save(issue: Issue, req: UpdateIssueRequest) {
    if (Object.keys(req).length === 0) return;

    this.moveMutation.mutate({ id: issue.id, req });
  }
}
