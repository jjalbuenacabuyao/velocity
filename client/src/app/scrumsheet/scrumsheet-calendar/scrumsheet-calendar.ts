import { DatePipe } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { CalendarApi, CalendarOptions, EventInput } from '@fullcalendar/core';
import { EventImpl } from '@fullcalendar/core/internal';
import { FullCalendarComponent, FullCalendarModule } from '@fullcalendar/angular';
import interactionPlugin from '@fullcalendar/interaction';
import timeGridPlugin from '@fullcalendar/timegrid';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { WorklogDraftPatch, WorklogPopoverCloseResult } from '@_shared/worklog/injection-tokens';
import { QueryKeys } from '@_shared/worklog/_store/query-keys';
import { WorklogCalendarPopoverService } from '@_shared/worklog/worklog-calendar-popover';
import { getPreviewEventRange } from '@_shared/worklog/worklog-calendar-event-utils';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { WorkLog } from '@core/types';
import { WorklogQueries } from '@core/queries';
import { Loader } from '@_shared/loader/loader';

const PREFERRED_VIEW_STORAGE_KEY = 'scrumsheet-preferred-view';
const SHOW_WEEKENDS_STORAGE_KEY = 'scrumsheet-show-weekends';

@Component({
  selector: 'vel-scrumsheet-calendar',
  imports: [FullCalendarModule, DatePipe, Loader],
  templateUrl: './scrumsheet-calendar.html',
  styleUrl: './scrumsheet-calendar.scss',
  host: { class: 'block h-full' },
  providers: [WorklogCalendarPopoverService],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScrumsheetCalendar implements AfterViewInit {
  private readonly worklogQueries = inject(WorklogQueries);
  private readonly queryKeyStore = inject(QueryKeys);
  private readonly breakpointObserver = inject(BreakpointObserver);
  private readonly popoverService = inject(WorklogCalendarPopoverService);

  readonly calendar = viewChild<FullCalendarComponent>('calendar');

  readonly calendarApi = signal<CalendarApi | null>(null);
  readonly calendarDate = signal(new Date());
  readonly preferredView = signal<'day' | 'week'>(this.getStoredPreferredView());
  readonly showWeekends = signal(this.getStoredShowWeekends());

  readonly startAndEndDateofWeek = computed(() => {
    const date = this.calendarDate();
    const day = date.getDay(); // 0..6 (Sun..Sat)

    const start = new Date(date);
    start.setDate(date.getDate() - day);
    start.setHours(0, 0, 0, 0);

    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);

    return { start: start.toISOString(), end: end.toISOString() };
  });
  private readonly draftWorkLogs = signal<EventInput[]>([]);
  private readonly pendingOpenFormForEventId = signal<string | null>(null);

  private readonly workLogsQueryKey = computed(() => {
    const { start, end } = this.startAndEndDateofWeek();
    return ['worklogs', start, end];
  });
  readonly workLogsQuery = injectQuery(() => {
    const { start, end } = this.startAndEndDateofWeek();

    return this.worklogQueries.mineByDateRange(start, end);
  });

  readonly workLogs = computed<EventInput[]>(() => {
    const logs = this.workLogsQuery.data() ?? [];
    const fromServer: EventInput[] = logs.map((w: WorkLog) => ({
      id: String(w.id),
      title: w.title,
      start: w.startDate,
      end: w.endDate,
      allDay: w.isAllDay,
      extendedProps: {
        id: w.id,
        description: w.description,
        savedStartDate: w.startDate,
        savedEndDate: w.endDate,
      },
    }));

    return [...fromServer, ...this.draftWorkLogs()];
  });

  private readonly isMobile = toSignal(
    this.breakpointObserver.observe(Breakpoints.Handset).pipe(map((result) => result.matches)),
    { initialValue: false },
  );

  readonly calendarOptions = computed<CalendarOptions>(() => ({
    initialView: 'timeGridWeek',
    plugins: [timeGridPlugin, interactionPlugin],
    headerToolbar: false,
    weekends: this.showWeekends(),
    nowIndicator: true,
    datesSet: (arg) => this.calendarDate.set(arg.view.calendar.getDate()),
    dateClick: (arg) => {
      this.addDraftWorkLog({
        title: '',
        start: arg.date.toISOString(),
        end: new Date(arg.date.getTime() + 60 * 60 * 1000).toISOString(),
        allDay: false,
        extendedProps: {
          description: '',
          savedStartDate: arg.date.toISOString(),
          savedEndDate: new Date(arg.date.getTime() + 60 * 60 * 1000).toISOString(),
        },
      });
    },
    eventClick: (arg) => this.openWorkLogDetailsPopover(arg.event, arg.el),
    eventDidMount: (info) => {
      if (this.popoverService.isConnectedToEvent(String(info.event.id))) {
        this.popoverService.repositionPopover(info.el as HTMLElement);
      }

      if (!this.pendingOpenFormForEventId()) return;
      if (String(info.event.id) !== this.pendingOpenFormForEventId()) return;

      this.pendingOpenFormForEventId.set(null);

      const draft = this.draftWorkLogs().find((e) => String(e.id) === String(info.event.id));
      if (!draft) return;

      this.openWorkLogFormPopover(draft, info.el as HTMLElement);
    },
  }));

  private readonly synchQueryKeyValue = effect(() => {
    this.queryKeyStore.setWorkLogQueryKey(this.workLogsQueryKey());
  });

  private readonly persistPreferences = effect(() => {
    this.setStoredPreferredView(this.preferredView());
    this.setStoredShowWeekends(this.showWeekends());
  });

  private readonly _syncViewToBreakpoint = effect(() => {
    const api = this.calendarApi();
    if (!api) return;

    this.applyView(this.isMobile() ? 'day' : this.preferredView());
  });

  ngAfterViewInit() {
    const api = this.calendar()?.getApi();
    if (!api) return;

    this.calendarDate.set(api.getDate());
    this.calendarApi.set(api);
  }

  goToToday() {
    this.calendarApi()?.today();
  }

  goToPreviousRange() {
    this.calendarApi()?.prev();
  }

  goToNextRange() {
    this.calendarApi()?.next();
  }

  setPreferredView(view: 'day' | 'week') {
    this.preferredView.set(view);
  }

  setShowWeekends(showWeekends: boolean) {
    this.showWeekends.set(showWeekends);
  }

  private applyView(view: 'day' | 'week') {
    const api = this.calendarApi();
    if (!api) return;

    const nextView = view === 'day' ? 'timeGridDay' : 'timeGridWeek';
    if (api.view.type !== nextView) {
      api.changeView(nextView);
    }
  }

  private getStoredPreferredView(): 'day' | 'week' {
    const storedView = this.storage()?.getItem(PREFERRED_VIEW_STORAGE_KEY);
    return storedView === 'day' ? 'day' : 'week';
  }

  private setStoredPreferredView(view: 'day' | 'week') {
    this.storage()?.setItem(PREFERRED_VIEW_STORAGE_KEY, view);
  }

  private getStoredShowWeekends() {
    return this.storage()?.getItem(SHOW_WEEKENDS_STORAGE_KEY) === 'true';
  }

  private setStoredShowWeekends(showWeekends: boolean) {
    this.storage()?.setItem(SHOW_WEEKENDS_STORAGE_KEY, String(showWeekends));
  }

  private storage() {
    return typeof localStorage === 'undefined' ? null : localStorage;
  }

  openWorkLogDetailsPopover(event: EventImpl, sourceElement: HTMLElement) {
    this.popoverService.openWorkLogDetailsPopover(event, sourceElement, {
      canManage: true,
      duplicate: (workLog) => this.duplicateWorkLog(workLog),
      openForm: (workLog, nextSourceElement) =>
        this.openWorkLogFormPopover(workLog, nextSourceElement),
    });
  }

  private duplicateWorkLog(workLog: EventInput) {
    const savedStartDate =
      (workLog.extendedProps?.['savedStartDate'] as string | undefined) ??
      (workLog.start as string | undefined);
    const savedEndDate =
      (workLog.extendedProps?.['savedEndDate'] as string | undefined) ??
      (workLog.end as string | undefined);

    this.addDraftWorkLog({
      title: workLog.title ?? '',
      start: (workLog.start as string | undefined) ?? savedStartDate ?? new Date().toISOString(),
      end: (workLog.end as string | undefined) ?? savedEndDate ?? new Date().toISOString(),
      allDay: workLog.allDay ?? false,
      extendedProps: {
        description: workLog.extendedProps?.['description'] ?? '',
        savedStartDate,
        savedEndDate,
      },
    });
  }

  private addDraftWorkLog(workLog: Omit<EventInput, 'id'>) {
    const id = `tmp-${crypto.randomUUID()}`;

    this.pendingOpenFormForEventId.set(id);
    this.draftWorkLogs.update((prev) => [...prev, { ...workLog, id }]);
  }

  openWorkLogFormPopover(workLog: EventInput, sourceElement: HTMLElement) {
    const id = String(workLog.id);

    const updateDraft = (patch: WorklogDraftPatch) => {
      const nextAllDay = patch.isAllDay ?? Boolean(workLog.allDay);
      const previewRange = getPreviewEventRange(
        patch.start ??
          (workLog.extendedProps?.['savedStartDate'] as string | undefined) ??
          workLog.start,
        patch.end ?? (workLog.extendedProps?.['savedEndDate'] as string | undefined) ?? workLog.end,
        nextAllDay,
      );

      this.draftWorkLogs.update((prev) =>
        prev.map((e) => {
          if (String(e.id) !== patch.id) return e;

          return {
            ...e,
            title: patch.title ?? e.title,
            start: previewRange.start ?? e.start,
            end: previewRange.end ?? e.end,
            allDay: nextAllDay,
            extendedProps: {
              ...(e.extendedProps ?? {}),
              savedStartDate: patch.start ?? e.extendedProps?.['savedStartDate'],
              savedEndDate: patch.end ?? e.extendedProps?.['savedEndDate'],
            },
          };
        }),
      );

      const api = this.calendarApi();
      if (!api) return;

      api.gotoDate(patch.start ?? api.getDate());

      const live = api.getEventById(patch.id);
      if (!live) return;

      if (patch.title != null) live.setProp('title', patch.title);
      if (patch.start != null || patch.end != null || patch.isAllDay != null) {
        live.setDates(previewRange.start ?? '', previewRange.end ?? '', { allDay: nextAllDay });
      }

      if (patch.start != null) {
        live.setExtendedProp('savedStartDate', patch.start);
      }

      if (patch.end != null) {
        live.setExtendedProp('savedEndDate', patch.end);
      }
    };

    const isDraft = !workLog.extendedProps?.['id'];
    const closeWithCleanup = (_result?: WorklogPopoverCloseResult) => {
      if (isDraft) {
        this.draftWorkLogs.update((prev) => prev.filter((e) => String(e.id) !== id));
      }
    };

    this.popoverService.openWorkLogFormPopover(workLog, sourceElement, {
      updateDraft,
      onClose: closeWithCleanup,
      reposition: () => this.popoverService.repositionPopover(),
    });
  }
}
