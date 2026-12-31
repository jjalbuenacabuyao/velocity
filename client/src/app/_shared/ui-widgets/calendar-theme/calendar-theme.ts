import { CalendarOptions, joinClassNames } from '@fullcalendar/angular';

const POPOVER_CLASS = 'calendar-popover';

/** Matches a day's open list of events, and the app's own popovers and menus. */
export const OPEN_POPOVER = `.${POPOVER_CLASS}, .cdk-overlay-pane:not(:has([role="tooltip"]))`;

export const CALENDAR_FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring';

const RESIZE_DOT =
  'absolute size-2 rounded-full border border-foreground bg-background';

// Only a mouse has the hover that shows the strip to drag. On a touchscreen a
// long press selects the event, which shows a dot at each end instead.
export function rowResizeHandle(edge: string, isSelected: boolean) {
  return isSelected
    ? `${RESIZE_DOT} top-1/2 ${edge} -mt-1`
    : `absolute inset-y-0 ${edge} hidden w-2 group-hover:block`;
}

export function columnResizeHandle(edge: string, isSelected: boolean) {
  return isSelected
    ? `${RESIZE_DOT} left-1/2 ${edge} -ml-1`
    : `absolute inset-x-0 ${edge} hidden h-2 group-hover:block`;
}

const SCREEN_MARGIN = 10;

// FullCalendar opens the list level with its day, even where that takes it past
// the bottom of the screen.
function keepOnScreen(popover: HTMLElement) {
  const { top, bottom } = popover.getBoundingClientRect();
  const hidden = bottom + SCREEN_MARGIN - window.innerHeight;

  if (hidden > 0) {
    popover.style.marginTop = `${-Math.min(hidden, top - SCREEN_MARGIN)}px`;
  }
}

/** The look of the grid, without the events, which each calendar draws. */
export const calendarTheme: CalendarOptions = {
  viewClass: 'border-b',
  tableHeaderClass: 'bg-background',
  dayHeaderRowClass: 'border',
  dayHeaderDividerClass: 'border-b',
  dayHeaderAlign: ({ inPopover }) => (inPopover ? 'start' : 'center'),
  dayHeaderClass: ({ inPopover }) =>
    inPopover ? '' : 'border border-transparent',
  dayHeaderDidMount: ({ el }) => {
    const popover = el.closest<HTMLElement>(`.${POPOVER_CLASS}`);
    // It gets its position only after this.
    if (popover) requestAnimationFrame(() => keepOnScreen(popover));
  },
  dayRowClass: 'border',
  dayCellClass: ({ inPopover, isOther }) =>
    inPopover ? '' : joinClassNames('border', isOther && 'bg-muted/30'),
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

  rowMoreLinkClass: joinClassNames(
    'mx-1 mb-0.5 rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground',
    CALENDAR_FOCUS_RING,
  ),
  rowMoreLinkInnerClass: 'truncate px-1.5 text-xs leading-5',
  popoverClass: `${POPOVER_CLASS} z-50 max-h-[calc(100dvh-1.25rem)] w-64 overflow-y-auto rounded-lg border bg-popover text-sm text-popover-foreground shadow-md`,
  popoverCloseClass: joinClassNames(
    'absolute end-2 top-2 flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground',
    CALENDAR_FOCUS_RING,
  ),
};

const DAY_HEADER_IN_POPOVER = 'px-3 pt-2.5 pb-1 text-sm font-medium';

/** A day's name, with what a view adds to today's. */
export function dayHeaderInnerClass(todayClass = '') {
  return ({ inPopover, isToday }: { inPopover: boolean; isToday: boolean }) =>
    inPopover
      ? DAY_HEADER_IN_POPOVER
      : joinClassNames(
          'px-1 py-1.5 text-xs font-medium',
          (isToday && todayClass) || 'text-muted-foreground',
        );
}
