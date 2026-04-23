import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { User, WorkLog } from '@core/types';
import { CalendarOptions, EventInput } from '@fullcalendar/core';
import { EventImpl } from '@fullcalendar/core/internal';
import { FullCalendarComponent, FullCalendarModule } from '@fullcalendar/angular';
import interactionPlugin from '@fullcalendar/interaction';
import timeGridPlugin from '@fullcalendar/timegrid';
import { UserRepo } from '@core/services';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { QueryKeys } from '@_shared/worklog/_store/query-keys';
import { WorklogDraftPatch, WorklogPopoverCloseResult } from '@_shared/worklog/injection-tokens';
import { WorklogCalendarPopoverService } from '@_shared/worklog/worklog-calendar-popover';
import { getPreviewEventRange } from '@_shared/worklog/worklog-calendar-event-utils';
import {
  addDays,
  clipToSelectedDay,
  dayKey,
  dayOffset,
  endOfDay,
  findRenderedEvent,
  startOfDay,
  withColumnDate,
} from './scrum-calendar-utils';

type MemberColumn = {
  key: string;
  member: User;
  date: Date;
};

const MEMBER_COLUMN_MIN_WIDTH = 320;
const TIME_AXIS_MIN_WIDTH = 72;

@Component({
  selector: 'vel-scrum-calendar',
  imports: [DatePipe, FullCalendarModule],
  templateUrl: './scrum-calendar.html',
  styleUrl: './scrum-calendar.css',
  providers: [WorklogCalendarPopoverService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block h-full min-h-0',
  },
})
export class ScrumCalendar {
  private readonly userRepo = inject(UserRepo);
  private readonly queryKeyStore = inject(QueryKeys);
  private readonly popoverService = inject(WorklogCalendarPopoverService);
  readonly calendar = viewChild<FullCalendarComponent>('calendar');

  readonly workspaceId = input.required<number>();
  readonly selectedDate = input.required<Date>();
  readonly members = input<User[]>([]);
  readonly workLogs = input<WorkLog[]>([]);
  readonly isLoading = input(false);
  private readonly draftWorkLogs = signal<EventInput[]>([]);
  private readonly pendingOpenFormForEventId = signal<string | null>(null);
  private readonly meQuery = injectQuery(() => ({
    queryKey: ['me'],
    queryFn: () => this.userRepo.getMe(),
  }));
  private readonly workspaceWorklogsQueryKey = computed(() => {
    const start = startOfDay(this.selectedDate()).toISOString();
    const end = endOfDay(this.selectedDate()).toISOString();
    return ['workspace-worklogs', this.workspaceId(), start, end];
  });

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
    const selectedDate = startOfDay(this.selectedDate());

    return this.members().map((member, index) => {
      const date = new Date(selectedDate);
      date.setDate(date.getDate() + index);

      return {
        key: dayKey(date),
        member,
        date,
      };
    });
  });

  private readonly memberColumnByUserId = computed(
    () => new Map(this.memberColumns().map((column) => [column.member.id, column])),
  );

  protected readonly calendarEvents = computed<EventInput[]>(() => {
    const selectedDayStart = startOfDay(this.selectedDate());
    const selectedDayEnd = endOfDay(this.selectedDate());

    const events = this.workLogs().flatMap((workLog) => {
      const column = this.memberColumnByUserId().get(workLog.userId);
      if (!column) return [];

      const clippedRange = clipToSelectedDay(workLog, selectedDayStart, selectedDayEnd);
      if (!clippedRange) return [];

      return [
        {
          id: String(workLog.id),
          title: workLog.title,
          start: withColumnDate(clippedRange.start, column.date).toISOString(),
          end: withColumnDate(clippedRange.end, column.date).toISOString(),
          allDay: workLog.isAllDay,
          extendedProps: {
            id: workLog.id,
            description: workLog.description,
            memberName: `${column.member.firstName} ${column.member.lastName}`.trim(),
            savedStartDate: workLog.startDate,
            savedEndDate: workLog.endDate,
            userId: workLog.userId,
          },
        },
      ];
    });

    return [...events, ...this.draftWorkLogs()];
  });

  protected readonly calendarOptions = computed<CalendarOptions>(() => {
    const memberColumns = this.memberColumns();
    const firstColumnDate = memberColumns[0]?.date ?? startOfDay(this.selectedDate());
    const columnCount = Math.max(memberColumns.length, 1);
    const endDate = addDays(firstColumnDate, columnCount);

    return {
      initialView: 'memberTimeGrid',
      initialDate: firstColumnDate,
      plugins: [timeGridPlugin, interactionPlugin],
      headerToolbar: false,
      height: '100%',
      expandRows: true,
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
      dateClick: ({ date }) => {
        const member = this.memberForDate(date);
        const me = this.meQuery.data();
        if (!member || !me || member.id !== me.id) return;

        const actualStart = withColumnDate(date, this.selectedDate());
        const actualEnd = new Date(actualStart.getTime() + 60 * 60 * 1000);
        const id = `tmp-${crypto.randomUUID()}`;
        const memberColumn = this.memberColumnByUserId().get(member.id);

        const newWorklog: EventInput = {
          id,
          title: '',
          start: date.toISOString(),
          end: withColumnDate(actualEnd, memberColumn?.date ?? date).toISOString(),
          allDay: false,
          extendedProps: {
            description: '',
            savedStartDate: actualStart.toISOString(),
            savedEndDate: actualEnd.toISOString(),
            userId: member.id,
          },
        };

        this.pendingOpenFormForEventId.set(id);
        this.draftWorkLogs.update((prev) => [...prev, newWorklog]);
      },
      eventClick: ({ event, el }) => this.openWorkLogDetailsPopover(event, el as HTMLElement),
      eventDidMount: ({ event, el }) => {
        if (this.popoverService.isConnectedToEvent(String(event.id))) {
          this.popoverService.repositionPopover(el as HTMLElement);
        }

        if (!this.pendingOpenFormForEventId()) return;
        if (String(event.id) !== this.pendingOpenFormForEventId()) return;

        this.pendingOpenFormForEventId.set(null);

        const draft = this.draftWorkLogs().find((item) => String(item.id) === String(event.id));
        if (!draft) return;

        this.openWorkLogFormPopover(draft, el as HTMLElement);
      },
    };
  });
  private readonly syncQueryKey = effect(() => {
    this.queryKeyStore.setWorkLogQueryKey(this.workspaceWorklogsQueryKey());
  });

  protected openWorkLogDetailsPopover(event: EventImpl, sourceElement: HTMLElement) {
    this.popoverService.openWorkLogDetailsPopover(event, sourceElement, {
      canManage: this.meQuery.data()?.id === event.extendedProps['userId'],
      openForm: (workLog, nextSourceElement) =>
        this.openWorkLogFormPopover(workLog, nextSourceElement),
    });
  }

  protected openWorkLogFormPopover(workLog: EventInput, sourceElement: HTMLElement) {
    const id = String(workLog.id);

    const updateDraft = (patch: WorklogDraftPatch) => {
      const memberUserId =
        Number(workLog.extendedProps?.['userId']) ||
        Number(
          this.draftWorkLogs().find((item) => String(item.id) === patch.id)?.extendedProps?.[
            'userId'
          ],
        );
      const memberColumn = this.memberColumnByUserId().get(memberUserId);

      const displayedStart =
        patch.start && memberColumn
          ? withColumnDate(new Date(patch.start), memberColumn.date).toISOString()
          : undefined;
      const displayedEnd =
        patch.end && memberColumn
          ? withColumnDate(new Date(patch.end), memberColumn.date).toISOString()
          : undefined;
      const nextAllDay = patch.isAllDay ?? Boolean(workLog.allDay);
      const previewRange = getPreviewEventRange(
        displayedStart ??
          (this.draftWorkLogs().find((item) => String(item.id) === patch.id)?.start as
            | string
            | undefined) ??
          (workLog.start as string | undefined),
        displayedEnd ??
          (this.draftWorkLogs().find((item) => String(item.id) === patch.id)?.end as
            | string
            | undefined) ??
          (workLog.end as string | undefined),
        nextAllDay,
      );

      this.draftWorkLogs.update((prev) =>
        prev.map((item) => {
          if (String(item.id) !== patch.id) return item;

          return {
            ...item,
            title: patch.title ?? item.title,
            start: previewRange.start ?? item.start,
            end: previewRange.end ?? item.end,
            allDay: nextAllDay,
            extendedProps: {
              ...(item.extendedProps ?? {}),
              savedStartDate: patch.start ?? item.extendedProps?.['savedStartDate'],
              savedEndDate: patch.end ?? item.extendedProps?.['savedEndDate'],
            },
          };
        }),
      );

      const liveEvent = findRenderedEvent(this.calendar(), patch.id);
      if (!liveEvent) return;

      if (patch.title != null) {
        liveEvent.setProp('title', patch.title);
      }

      if (displayedStart != null || displayedEnd != null || patch.isAllDay != null) {
        liveEvent.setDates(
          previewRange.start ?? '',
          previewRange.end ?? '',
          { allDay: nextAllDay },
        );
      }

      if (patch.start != null) {
        liveEvent.setExtendedProp('savedStartDate', patch.start);
      }

      if (patch.end != null) {
        liveEvent.setExtendedProp('savedEndDate', patch.end);
      }
    };

    const isDraft = !workLog.extendedProps?.['id'];
    const closeWithCleanup = (_result?: WorklogPopoverCloseResult) => {
      if (isDraft) {
        this.draftWorkLogs.update((prev) => prev.filter((item) => String(item.id) !== id));
      }
    };

    this.popoverService.openWorkLogFormPopover(workLog, sourceElement, {
      updateDraft,
      onClose: closeWithCleanup,
      reposition: () => this.popoverService.repositionPopover(),
    });
  }

  protected memberForDate(date: Date) {
    const memberColumns = this.memberColumns();
    const firstColumnDate = memberColumns[0]?.date;
    if (!firstColumnDate) return undefined;

    const columnIndex = dayOffset(date, firstColumnDate);
    return memberColumns[columnIndex]?.member;
  }

  protected memberInitial(member: User) {
    return (member.firstName?.[0] ?? member.lastName?.[0] ?? '?').toUpperCase();
  }
}
