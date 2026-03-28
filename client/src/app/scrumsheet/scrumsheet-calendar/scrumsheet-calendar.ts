import { DatePipe } from '@angular/common';
import {
  Overlay,
  OverlayRef,
  ConnectedPosition,
  FlexibleConnectedPositionStrategy,
} from '@angular/cdk/overlay';
import { ComponentPortal, ComponentType } from '@angular/cdk/portal';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  Injector,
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
import {
  WORKLOG_FORM_DATA,
  WORKLOG_FORM_UPDATE,
  WORKLOG_POPOVER_CAN_MANAGE,
  WORKLOG_POPOVER_CLOSE,
  WORKLOG_POPOVER_DATA,
  WORKLOG_POPOVER_EDIT,
  WORKLOG_POPOVER_REPOSITION,
  WorklogPopoverCloseResult,
} from '../injection-tokens';
import { WorklogPopover } from '@_shared/worklog-popover/worklog-popover';
import { WorklogForm } from '../worklog-form/worklog-form';
import { QueryKeys } from '../_store/query-keys';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { WorkLog } from '@core/types';
import { WorklogRepo } from '@core/services';

const PREFERRED_VIEW_STORAGE_KEY = 'scrumsheet-preferred-view';
const SHOW_WEEKENDS_STORAGE_KEY = 'scrumsheet-show-weekends';

const POPOVER_POSITIONS: ConnectedPosition[] = [
  { originX: 'end', originY: 'top', overlayX: 'start', overlayY: 'top', offsetX: 8 },
  { originX: 'start', originY: 'top', overlayX: 'end', overlayY: 'top', offsetX: -8 },
  { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 8 },
  { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -8 },
  { originX: 'center', originY: 'bottom', overlayX: 'center', overlayY: 'top', offsetY: 8 },
  { originX: 'center', originY: 'top', overlayX: 'center', overlayY: 'bottom', offsetY: -8 },
];

type ProviderSpec = { provide: unknown; useValue: unknown };

@Component({
  selector: 'vel-scrumsheet-calendar',
  imports: [FullCalendarModule, DatePipe],
  templateUrl: './scrumsheet-calendar.html',
  styleUrl: './scrumsheet-calendar.scss',
  host: { class: 'block h-full' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScrumsheetCalendar implements AfterViewInit {
  private readonly workLogRepo = inject(WorklogRepo);
  private readonly queryKeyStore = inject(QueryKeys);
  private readonly breakpointObserver = inject(BreakpointObserver);

  private readonly overlay = inject(Overlay);
  private readonly injector = inject(Injector);
  private overlayRef: OverlayRef | null = null;
  private popoverPositionStrategy: FlexibleConnectedPositionStrategy | null = null;
  private activePopoverEventId: string | null = null;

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
  readonly workLogsQuery = injectQuery(() => ({
    queryKey: this.workLogsQueryKey(),
    queryFn: () => {
      const { start, end } = this.startAndEndDateofWeek();
      return this.workLogRepo.getMyWorkLogs(start, end);
    },
  }));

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
    events: this.workLogs(),
    datesSet: (arg) => this.calendarDate.set(arg.view.calendar.getDate()),
    dateClick: (arg) => {
      const start = arg.date;
      const end = new Date(start.getTime() + 60 * 60 * 1000);
      const id = `tmp-${crypto.randomUUID()}`;

      const newWorklog: EventInput = {
        id: id,
        title: '',
        start: start.toISOString(),
        end: end.toISOString(),
        allDay: false,
        extendedProps: {
          description: '',
        },
      };
      this.pendingOpenFormForEventId.set(id);
      this.draftWorkLogs.update((prev) => [...prev, newWorklog]);
    },
    eventClick: (arg) => this.openWorkLogDetailsPopover(arg.event, arg.el),
    eventDidMount: (info) => {
      if (this.overlayRef && this.activePopoverEventId === String(info.event.id)) {
        this.repositionPopover(info.el as HTMLElement);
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
    const editWorklog = () => {
      const workLogInput: EventInput = {
        id: event.id,
        title: event.title,
        start: event.startStr || event.start?.toISOString(),
        end: event.endStr || event.end?.toISOString(),
        allDay: event.allDay,
        extendedProps: { ...event.extendedProps },
      };

      this.closePopover();
      this.openWorkLogFormPopover(workLogInput, sourceElement);
    };

    this.openPopover(
      sourceElement,
      WorklogPopover,
      [
        { provide: WORKLOG_POPOVER_DATA, useValue: event },
        { provide: WORKLOG_POPOVER_CAN_MANAGE, useValue: true },
        { provide: WORKLOG_POPOVER_EDIT, useValue: editWorklog },
      ],
      undefined,
      String(event.id),
    );
  }

  openWorkLogFormPopover(workLog: EventInput, sourceElement: HTMLElement) {
    const id = String(workLog.id);

    const updateDraft = (patch: {
      id: string;
      title?: string;
      start?: string;
      end?: string;
      isAllDay?: boolean;
    }) => {
      // Update the draft array (this drives your computed events)
      this.draftWorkLogs.update((prev) =>
        prev.map((e) => {
          if (String(e.id) !== patch.id) return e;
          return {
            ...e,
            title: patch.title ?? e.title,
            start: patch.start ?? e.start,
            end: patch.end ?? e.end,
            allDay: patch.isAllDay ?? e.allDay,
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
        live.setDates(
          (patch.start ?? live.start?.toISOString() ?? '') as string,
          (patch.end ?? live.end?.toISOString() ?? '') as string,
          { allDay: patch.isAllDay ?? live.allDay },
        );
      }
    };

    const isDraft = !workLog.extendedProps?.['id'];
    const closeWithCleanup = (_result?: WorklogPopoverCloseResult) => {
      if (isDraft) {
        this.draftWorkLogs.update((prev) => prev.filter((e) => String(e.id) !== id));
      }
      this.closePopover();
    };

    this.openPopover(
      sourceElement,
      WorklogForm,
      [
        { provide: WORKLOG_FORM_DATA, useValue: workLog },
        { provide: WORKLOG_FORM_UPDATE, useValue: updateDraft },
        { provide: WORKLOG_POPOVER_REPOSITION, useValue: () => this.repositionPopover() },
      ],
      closeWithCleanup,
      id,
    );
  }

  private openPopover<T>(
    sourceElement: HTMLElement,
    component: ComponentType<T>,
    extraProviders: ProviderSpec[],
    closeOverride?: (result?: WorklogPopoverCloseResult) => void,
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

    const closeFn = closeOverride ?? (() => this.closePopover());

    overlayRef.backdropClick().subscribe(() => closeFn({ action: 'cancel' }));

    overlayRef.keydownEvents().subscribe((e) => {
      if (e.key === 'Escape') closeFn({ action: 'cancel' });
    });

    const portalInjector = Injector.create({
      parent: this.injector,
      providers: [...extraProviders, { provide: WORKLOG_POPOVER_CLOSE, useValue: closeFn }],
    });

    overlayRef.attach(new ComponentPortal(component, null, portalInjector));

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
