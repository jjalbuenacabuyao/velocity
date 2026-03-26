import { DatePipe } from '@angular/common';
import {
  Overlay,
  OverlayRef,
  ConnectedPosition,
  FlexibleConnectedPositionStrategy,
} from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  Injector,
  input,
} from '@angular/core';
import { User, WorkLog } from '@core/types';
import { CalendarOptions, EventInput } from '@fullcalendar/core';
import { EventImpl } from '@fullcalendar/core/internal';
import { FullCalendarModule } from '@fullcalendar/angular';
import timeGridPlugin from '@fullcalendar/timegrid';
import { UserRepo } from '@core/services';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { WorklogPopover } from '@_shared/worklog-popover/worklog-popover';
import {
  WORKLOG_POPOVER_CAN_MANAGE,
  WORKLOG_POPOVER_CLOSE,
  WORKLOG_POPOVER_DATA,
  WorklogPopoverCloseResult,
} from '../../scrumsheet/injection-tokens';

type MemberColumn = {
  key: string;
  member: User;
  date: Date;
};

const MEMBER_COLUMN_MIN_WIDTH = 220;
const TIME_AXIS_MIN_WIDTH = 72;

const POPOVER_POSITIONS: ConnectedPosition[] = [
  { originX: 'end', originY: 'top', overlayX: 'start', overlayY: 'top', offsetX: 8 },
  { originX: 'start', originY: 'top', overlayX: 'end', overlayY: 'top', offsetX: -8 },
  { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 8 },
  { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -8 },
  { originX: 'center', originY: 'bottom', overlayX: 'center', overlayY: 'top', offsetY: 8 },
  { originX: 'center', originY: 'top', overlayX: 'center', overlayY: 'bottom', offsetY: -8 },
];

@Component({
  selector: 'vel-scrum-calendar',
  imports: [DatePipe, FullCalendarModule],
  templateUrl: './scrum-calendar.html',
  styleUrl: './scrum-calendar.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block h-full min-h-0',
  },
})
export class ScrumCalendar {
  private readonly overlay = inject(Overlay);
  private readonly injector = inject(Injector);
  private readonly userRepo = inject(UserRepo);
  private overlayRef: OverlayRef | null = null;
  private popoverPositionStrategy: FlexibleConnectedPositionStrategy | null = null;
  private activePopoverEventId: string | null = null;

  readonly selectedDate = input.required<Date>();
  readonly members = input<User[]>([]);
  readonly workLogs = input<WorkLog[]>([]);
  readonly isLoading = input(false);
  private readonly meQuery = injectQuery(() => ({
    queryKey: ['me'],
    queryFn: () => this.userRepo.getMe(),
  }));

  protected readonly calendarRenderKey = computed(() =>
    this.memberColumns()
      .map((column) => `${column.member.id}-${column.key}`)
      .join('|'),
  );
  protected readonly calendarMinWidth = computed(
    () =>
      `max(100%, ${this.memberColumns().length * MEMBER_COLUMN_MIN_WIDTH + TIME_AXIS_MIN_WIDTH}px)`,
  );

  protected readonly memberColumns = computed<MemberColumn[]>(() => {
    const selectedDate = this.startOfDay(this.selectedDate());

    return this.members().map((member, index) => {
      const date = new Date(selectedDate);
      date.setDate(date.getDate() + index);

      return {
        key: this.dayKey(date),
        member,
        date,
      };
    });
  });

  private readonly memberColumnByUserId = computed(
    () => new Map(this.memberColumns().map((column) => [column.member.id, column])),
  );

  protected readonly calendarEvents = computed<EventInput[]>(() => {
    const selectedDayStart = this.startOfDay(this.selectedDate());
    const selectedDayEnd = this.endOfDay(this.selectedDate());

    return this.workLogs().flatMap((workLog) => {
      const column = this.memberColumnByUserId().get(workLog.userId);
      if (!column) return [];

      const clippedRange = this.clipToSelectedDay(workLog, selectedDayStart, selectedDayEnd);
      if (!clippedRange) return [];

      return [
        {
          id: String(workLog.id),
          title: workLog.title,
          start: this.withColumnDate(clippedRange.start, column.date).toISOString(),
          end: this.withColumnDate(clippedRange.end, column.date).toISOString(),
          allDay: false,
          extendedProps: {
            id: workLog.id,
            description: workLog.description,
            memberName: `${column.member.firstName} ${column.member.lastName}`.trim(),
            userId: workLog.userId,
          },
        },
      ];
    });
  });

  protected readonly calendarOptions = computed<CalendarOptions>(() => {
    const memberColumns = this.memberColumns();
    const firstColumnDate = memberColumns[0]?.date ?? this.startOfDay(this.selectedDate());
    const columnCount = Math.max(memberColumns.length, 1);
    const endDate = this.addDays(firstColumnDate, columnCount);

    return {
      initialView: 'memberTimeGrid',
      initialDate: firstColumnDate,
      plugins: [timeGridPlugin],
      headerToolbar: false,
      height: '100%',
      allDaySlot: false,
      nowIndicator: false,
      weekends: true,
      eventOrder: 'start,-duration,title',
      views: {
        memberTimeGrid: {
          type: 'timeGrid',
          duration: { days: columnCount },
        },
      },
      visibleRange: {
        start: firstColumnDate,
        end: endDate,
      },
      eventClick: ({ event, el }) => this.openWorkLogDetailsPopover(event, el as HTMLElement),
      eventDidMount: ({ event, el }) => {
        if (this.overlayRef && this.activePopoverEventId === String(event.id)) {
          this.repositionPopover(el as HTMLElement);
        }
      },
    };
  });

  protected openWorkLogDetailsPopover(event: EventImpl, sourceElement: HTMLElement) {
    const canManage = this.meQuery.data()?.id === event.extendedProps['userId'];

    this.openPopover(
      sourceElement,
      [
        { provide: WORKLOG_POPOVER_DATA, useValue: event },
        { provide: WORKLOG_POPOVER_CAN_MANAGE, useValue: canManage },
      ],
      String(event.id),
    );
  }

  protected memberForDate(date: Date) {
    const memberColumns = this.memberColumns();
    const firstColumnDate = memberColumns[0]?.date;
    if (!firstColumnDate) return undefined;

    const columnIndex = this.dayOffset(date, firstColumnDate);
    return memberColumns[columnIndex]?.member;
  }

  protected memberInitial(member: User) {
    return (member.firstName?.[0] ?? member.lastName?.[0] ?? '?').toUpperCase();
  }

  private clipToSelectedDay(workLog: WorkLog, start: Date, end: Date) {
    const workLogStart = new Date(workLog.startDate);
    const workLogEnd = new Date(workLog.endDate);

    const clippedStart = workLogStart > start ? workLogStart : start;
    const clippedEnd = workLogEnd < end ? workLogEnd : end;

    if (clippedStart >= clippedEnd) return null;

    return {
      start: clippedStart,
      end: clippedEnd,
    };
  }

  private withColumnDate(source: Date, targetDate: Date) {
    const next = new Date(source);
    next.setFullYear(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate());
    return next;
  }

  private startOfDay(date: Date) {
    const next = new Date(date);
    next.setHours(0, 0, 0, 0);
    return next;
  }

  private endOfDay(date: Date) {
    const next = new Date(date);
    next.setHours(23, 59, 59, 999);
    return next;
  }

  private addDays(date: Date, days: number) {
    const next = new Date(date);
    next.setDate(next.getDate() + days);
    return next;
  }

  private dayOffset(date: Date, from: Date) {
    return this.dayStamp(date) - this.dayStamp(from);
  }

  private dayStamp(date: Date) {
    return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  }

  private dayKey(date: Date) {
    const year = date.getFullYear();
    const month = `${date.getMonth() + 1}`.padStart(2, '0');
    const day = `${date.getDate()}`.padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  private openPopover(
    sourceElement: HTMLElement,
    extraProviders: { provide: unknown; useValue: unknown }[],
    connectedEventId?: string,
  ) {
    this.closePopover();

    const positionStrategy = this.overlay
      .position()
      .flexibleConnectedTo(sourceElement)
      .withFlexibleDimensions(false)
      .withPush(true)
      .withViewportMargin(24)
      .withPositions(POPOVER_POSITIONS);

    const overlayRef = this.overlay.create({
      positionStrategy,
      hasBackdrop: true,
      backdropClass: 'bg-transparent',
      scrollStrategy: this.overlay.scrollStrategies.reposition(),
      disposeOnNavigation: true,
    });

    this.overlayRef = overlayRef;
    this.popoverPositionStrategy = positionStrategy;
    this.activePopoverEventId = connectedEventId ?? null;

    const closeFn = (_result?: WorklogPopoverCloseResult) => {
      this.closePopover();
    };

    overlayRef.backdropClick().subscribe(() => closeFn({ action: 'cancel' }));
    overlayRef.keydownEvents().subscribe((event) => {
      if (event.key === 'Escape') closeFn({ action: 'cancel' });
    });

    const portalInjector = Injector.create({
      parent: this.injector,
      providers: [...extraProviders, { provide: WORKLOG_POPOVER_CLOSE, useValue: closeFn }],
    });

    overlayRef.attach(new ComponentPortal(WorklogPopover, null, portalInjector));
    queueMicrotask(() => overlayRef.updatePosition());
  }

  private repositionPopover(sourceElement?: HTMLElement) {
    if (!this.overlayRef) return;

    if (sourceElement) {
      this.popoverPositionStrategy?.setOrigin(sourceElement);
    }

    queueMicrotask(() => this.overlayRef?.updatePosition());
  }

  private closePopover() {
    this.overlayRef?.dispose();
    this.overlayRef = null;
    this.popoverPositionStrategy = null;
    this.activePopoverEventId = null;
  }
}
