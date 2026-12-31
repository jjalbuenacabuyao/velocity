import {
  afterRenderEffect,
  Component,
  computed,
  DOCUMENT,
  ElementRef,
  inject,
  input,
  output,
  untracked,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import {
  CalendarOptions,
  DateSpanApi,
  EventApi,
  EventInput,
  FullCalendarComponent,
  FullCalendarModule,
  joinClassNames,
} from '@fullcalendar/angular';
import dayGridPlugin from '@fullcalendar/angular/daygrid';
import interactionPlugin from '@fullcalendar/angular/interaction';
import timeGridPlugin from '@fullcalendar/angular/timegrid';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCheck, lucideX } from '@ng-icons/lucide';
import { DateTime } from 'luxon';
import { ScrumTask, ScrumTaskDraft } from '@_shared/types';
import { CalendarDayHeader } from '@_shared/ui-widgets/calendar-theme/calendar-day-header';
import {
  CALENDAR_FOCUS_RING,
  calendarTheme,
  columnResizeHandle,
  dayHeaderInnerClass,
  OPEN_POPOVER,
} from '@_shared/ui-widgets/calendar-theme/calendar-theme';
import { taskColorClass } from '../task-colors';
import {
  allDayDate,
  allDaySpan,
  defaultTimes,
  TaskTimes,
  TimeSpan,
  toTaskTimes,
} from '../task-times';

export type SheetSpan = 'day' | 'week' | 'month';

export type ShownDates = {
  title: string;
  /** All that is on screen, a month's neighbouring days included. */
  from: string;
  to: string;
  /** The day, week or month itself. */
  periodStart: Date;
  periodEnd: Date;
};

export type TaskMove = {
  task: ScrumTask;
  times: TimeSpan;
  /** Puts it back where it was. */
  revert: () => void;
};

const VIEWS: Record<SheetSpan, string> = {
  day: 'timeGridDay',
  week: 'timeGridWeek',
  month: 'dayGridMonth',
};

const DRAFT_CLASS = 'scrum-task-draft';
const SNAP_MINUTES = 15;
const DAY_MS = 24 * 60 * 60 * 1000;

function toTimeSpan(start: Date, end: Date): TimeSpan {
  return {
    startsAt: start.toISOString(),
    endsAt: end.toISOString(),
    isAllDay: false,
  };
}

function toEvent(task: ScrumTask | ScrumTaskDraft): EventInput {
  return {
    title: task.title,
    extendedProps: { task },
    ...(task.isAllDay
      ? { allDay: true, start: allDayDate(task), durationEditable: false }
      : { start: task.startsAt, end: task.endsAt }),
  };
}

/** All of one day, or less than one. */
function isTaskLength({ start, end, allDay }: DateSpanApi): boolean {
  const days = (end.getTime() - start.getTime()) / DAY_MS;

  return allDay ? Math.round(days) === 1 : days < 1;
}

@Component({
  selector: 'vel-scrum-calendar',
  imports: [CalendarDayHeader, FullCalendarModule, NgIcon],
  templateUrl: './scrum-calendar.html',
  styleUrl: './scrum-calendar.css',
  // FullCalendar's own elements are outside this component's template.
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideCheck, lucideX })],
  host: {
    class: 'relative isolate block min-w-0 overflow-hidden',
    '(pointerdown)': 'notePopover()',
  },
})
export class ScrumCalendar {
  readonly tasks = input.required<ScrumTask[]>();
  /** A task that is being added. */
  readonly draft = input<ScrumTaskDraft | null>(null);
  readonly span = input.required<SheetSpan>();
  /** A day of the period to show, or null for today's. */
  readonly day = input<string | null>(null);
  readonly weekends = input(false);
  readonly editable = input(false);

  readonly datesShown = output<ShownDates>();
  readonly create = output<TaskTimes>();
  /** A task was clicked, and where it is on screen. */
  readonly opened = output<{ task: ScrumTask; anchor: DOMRect }>();
  readonly moved = output<TaskMove>();

  private readonly document = inject(DOCUMENT);
  private readonly host =
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly calendar = viewChild.required(FullCalendarComponent);

  // A press outside an open popover closes it. The same click on the calendar
  // must not ask for a new task too.
  private closingPopover = false;

  protected readonly events = computed<EventInput[]>(() => {
    const draft = this.draft();
    const events = this.tasks().map((task) => ({
      ...toEvent(task),
      id: task.id,
    }));

    return draft
      ? [
          ...events,
          {
            ...toEvent(draft),
            id: 'draft',
            title: draft.title.trim() || '(No title)',
            editable: false,
            extendedProps: { task: draft, isDraft: true },
          },
        ]
      : events;
  });

  protected readonly options = computed<CalendarOptions>(() => {
    const editable = this.editable();
    const clickable = editable && 'cursor-pointer hover:bg-muted/50';

    return {
      ...this.fixedOptions,
      editable,
      selectable: editable,
      weekends: this.weekends(),
      views: {
        // The day asked for, whichever it is.
        [VIEWS.day]: { weekends: true },
        timeGrid: {
          dayHeaderFormat: { weekday: 'short', day: 'numeric' },
        },
        dayGrid: {
          // A drag across days has no times to give the task.
          selectable: false,
          dayCellClass: ({ inPopover }) => !inPopover && clickable,
          dayCellTopInnerClass: ({ isToday }) =>
            isToday && 'dark:bg-neutral-600 dark:text-white',
        },
      },
    };
  });

  private readonly fixedOptions: CalendarOptions = {
    plugins: [dayGridPlugin, interactionPlugin, timeGridPlugin],
    initialView: VIEWS.week,
    headerToolbar: false,
    height: '100%',
    firstDay: 1,
    fixedWeekCount: false,
    dayMaxEvents: true,
    allDayText: 'All day',
    // A task dropped from the all-day row onto a time gets an hour.
    forceEventDuration: true,
    nowIndicator: true,
    slotDuration: { hours: 1 },
    snapDuration: { minutes: SNAP_MINUTES },
    slotMinHeight: 52,
    scrollTime: '08:00:00',
    scrollTimeReset: false,
    eventDisplay: 'block',
    eventInteractive: true,
    eventResizableFromStart: true,
    eventShortHeight: 44,
    slotEventOverlap: false,
    // A late task that ends in the small hours stays on the day it began.
    nextDayThreshold: '06:00:00',

    datesSet: ({ start, end, view }) =>
      this.datesShown.emit({
        title: view.title,
        from: start.toISOString(),
        to: end.toISOString(),
        periodStart: view.currentStart,
        periodEnd: view.currentEnd,
      }),
    // A click, or a tap on a touchscreen. A drag within one step is one too.
    dateClick: ({ date, allDay, view }) => {
      if (!this.editable() || this.closingPopover) return;

      const start = DateTime.fromJSDate(date);
      const times = defaultTimes(start.toISODate());
      this.create.emit(
        allDay
          ? // A day of the month view only looks like the all-day row.
            { ...times, isAllDay: view.type !== VIEWS.month }
          : { ...times, start: start.toFormat('HH:mm') },
      );
    },
    select: ({ start, end, allDay, view }) => {
      if (allDay || end.getTime() - start.getTime() <= SNAP_MINUTES * 60_000) {
        return;
      }

      view.calendar.unselect();
      // This comes just before the drag's own click, which a dialog that is
      // already open would take for a click outside it, and close.
      setTimeout(() => this.create.emit(toTaskTimes(toTimeSpan(start, end))));
    },
    selectAllow: isTaskLength,
    eventAllow: isTaskLength,
    eventClick: ({ event, el }) => {
      if (event.extendedProps['isDraft']) return;

      this.opened.emit({
        task: event.extendedProps['task'],
        anchor: this.visibleRect(el),
      });
    },
    eventDrop: ({ event, revert }) => this.move(event, revert),
    eventResize: ({ event, revert }) => this.move(event, revert),

    ...calendarTheme,
    dayHeaderInnerClass: dayHeaderInnerClass('text-foreground'),
    dayLaneClass: 'border',
    dayLaneInnerClass: 'mx-0.5',
    slotLaneClass: 'border',
    allDayHeaderClass: 'items-center justify-end',
    allDayHeaderInnerClass: 'px-2 text-xs/4 text-muted-foreground',
    allDayDividerClass: 'border-b',
    slotHeaderClass: 'justify-end',
    slotHeaderInnerClass: ({ isFirst }) =>
      joinClassNames(
        'relative -top-2 px-2 text-xs/4 text-muted-foreground',
        isFirst && 'hidden',
      ),
    slotHeaderDividerClass: ({ inTableHeader }) =>
      joinClassNames('border-e', inTableHeader && 'border-transparent'),
    nowIndicatorLineClass: '-m-px border border-destructive',
    nowIndicatorDotClass:
      '-m-1 size-0 rounded-full border-4 border-destructive',

    eventClass: ({ event, isSelected, isDragging }) =>
      joinClassNames(
        'group cursor-pointer',
        event.extendedProps['task'] &&
          taskColorClass(event.extendedProps['task']),
        event.extendedProps['isDraft'] && `${DRAFT_CLASS} shadow-md`,
        CALENDAR_FOCUS_RING,
        isSelected && 'outline-2 outline-ring',
        isDragging && 'shadow-md',
      ),
    columnEventClass: ({ isStart, isEnd }) =>
      joinClassNames(
        'border-x ring ring-background',
        isStart && 'rounded-t-sm border-t',
        isEnd && 'mb-px rounded-b-sm border-b',
      ),
    columnEventInnerClass: 'min-w-0 overflow-hidden',
    columnEventBeforeClass: ({ isStartResizable, isSelected }) =>
      isStartResizable && columnResizeHandle('-top-1', isSelected),
    columnEventAfterClass: ({ isEndResizable, isSelected }) =>
      isEndResizable && columnResizeHandle('-bottom-1', isSelected),
    rowEventClass: ({ isStart, isEnd }) =>
      joinClassNames(
        'mb-0.5 border-y',
        isStart && 'ms-1 rounded-s-sm border-s',
        isEnd && 'me-1 rounded-e-sm border-e',
      ),
    rowEventInnerClass: 'min-w-0',
  };

  private readonly syncShownDates = afterRenderEffect(() => {
    const api = this.calendar().getApi();
    const view = VIEWS[this.span()];
    const day = this.day() ?? DateTime.now().toISODate();

    untracked(() => api.changeView(view, day));
  });

  /** Scrolls to the task being added, or its day, and says where that is. */
  revealDraft(): DOMRect | null {
    const draft = this.draft();
    const day = draft && toTaskTimes(draft).day;
    // A full day in the month view keeps the draft in its list.
    const el =
      this.host.querySelector(`.${DRAFT_CLASS}`) ??
      this.host.querySelector(`[data-date="${day}"]`);

    el?.scrollIntoView({ block: 'nearest' });

    return el && this.visibleRect(el);
  }

  /** Where an element is, without what the calendar has scrolled out of view. */
  private visibleRect(el: Element): DOMRect {
    const rect = el.getBoundingClientRect();
    if (!this.host.contains(el)) return rect;

    const frame = this.host.getBoundingClientRect();
    const top = Math.max(rect.top, frame.top);
    const bottom = Math.max(top, Math.min(rect.bottom, frame.bottom));

    return new DOMRect(rect.left, top, rect.width, bottom - top);
  }

  protected notePopover() {
    this.closingPopover = !!this.document.querySelector(OPEN_POPOVER);
  }

  private move(
    { start, end, startStr, allDay, extendedProps }: EventApi,
    revert: () => void,
  ) {
    if (!start || !end) return;

    this.moved.emit({
      task: extendedProps['task'] as ScrumTask,
      times: allDay ? allDaySpan(startStr) : toTimeSpan(start, end),
      revert,
    });
  }
}
