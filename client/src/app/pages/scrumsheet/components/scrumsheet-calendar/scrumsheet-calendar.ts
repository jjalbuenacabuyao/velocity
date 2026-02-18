import { DatePipe } from '@angular/common';
import { Overlay, OverlayRef, ConnectedPosition } from '@angular/cdk/overlay';
import { ComponentPortal, ComponentType } from '@angular/cdk/portal';
import { Component, Injector, computed, inject, signal, viewChild } from '@angular/core';
import { CalendarApi, CalendarOptions, EventInput } from '@fullcalendar/core';
import { EventImpl } from '@fullcalendar/core/internal';
import { FullCalendarComponent, FullCalendarModule } from '@fullcalendar/angular';
import interactionPlugin from '@fullcalendar/interaction';
import timeGridPlugin from '@fullcalendar/timegrid';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { WorkLog } from '../../../../core/types';
import { WorkLogRepo } from '../../data/work-log-repo';
import {
  WORKLOG_FORM_DATA,
  WORKLOG_FORM_UPDATE,
  WORKLOG_POPOVER_CLOSE,
  WORKLOG_POPOVER_DATA,
  WorklogPopoverCloseResult,
} from '../../injection-tokens';
import { CalendarHeaderToolbar } from '../calendar-header-toolbar/calendar-header-toolbar';
import { WorklogForm } from '../worklog-form/worklog-form';
import { WorklogPopover } from '../worklog-popover/worklog-popover';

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
  imports: [FullCalendarModule, DatePipe, CalendarHeaderToolbar],
  templateUrl: './scrumsheet-calendar.html',
  styleUrl: './scrumsheet-calendar.scss',
  host: { class: 'block h-full' },
})
export class ScrumsheetCalendar {
  private readonly workLogRepo = inject(WorkLogRepo);

  private readonly overlay = inject(Overlay);
  private readonly injector = inject(Injector);
  private overlayRef: OverlayRef | null = null;

  readonly calendar = viewChild<FullCalendarComponent>('calendar');

  readonly calendarApi = signal<CalendarApi | null>(null);
  readonly calendarDate = signal(new Date());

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

  readonly workLogsQuery = injectQuery(() => ({
    queryKey: [`worklogs-${1}-${this.startAndEndDateofWeek().start}`],
    queryFn: () => {
      const { start, end } = this.startAndEndDateofWeek();
      return this.workLogRepo.getMyWorkLogs(1, start, end);
    },
  }));

  readonly workLogs = computed<EventInput[]>(() => {
    const logs = this.workLogsQuery.data() ?? [];
    const fromServer: EventInput[] = logs.map((w: WorkLog) => ({
      id: String(w.id),
      title: w.title,
      start: w.startDate,
      end: w.endDate,
      allDay: false,
      extendedProps: {
        id: w.id,
        description: w.description,
      },
    }));

    return [...fromServer, ...this.draftWorkLogs()];
  });

  readonly calendarOptions = computed<CalendarOptions>(() => ({
    initialView: 'timeGridWeek',
    plugins: [timeGridPlugin, interactionPlugin],
    headerToolbar: false,
    weekends: true,
    nowIndicator: true,
    events: this.workLogs(),
    datesSet: (arg) => this.calendarDate.set(arg.view.calendar.getDate()),
    dateClick: (arg) => {
      const start = arg.date;
      const end = new Date(start.getTime() + 60 * 60 * 1000);

      const newWorklog: EventInput = {
        id: `tmp-${crypto.randomUUID()}`,
        title: '',
        start: start.toISOString(),
        end: end.toISOString(),
        allDay: false,
        extendedProps: {
          description: '',
        },
      };
      this.draftWorkLogs.update((prev) => [...prev, newWorklog]);
      this.openWorkLogFormPopover(newWorklog, arg.dayEl);
    },

    eventClick: (arg) => this.openWorkLogDetailsPopover(arg.event, arg.el),
  }));

  ngAfterViewInit() {
    const api = this.calendar()?.getApi();
    if (!api) return;

    this.calendarDate.set(api.getDate());
    this.calendarApi.set(api);
  }

  openWorkLogDetailsPopover(event: EventImpl, sourceElement: HTMLElement) {
    this.openPopover(sourceElement, WorklogPopover, [
      { provide: WORKLOG_POPOVER_DATA, useValue: event },
    ]);
  }

  openWorkLogFormPopover(workLog: EventInput, sourceElement: HTMLElement) {
    const id = String(workLog.id);

    const updateDraft = (patch: { id: string; title?: string; start?: string; end?: string }) => {
      // Update the draft array (this drives your computed events)
      this.draftWorkLogs.update((prev) =>
        prev.map((e) => {
          if (String(e.id) !== patch.id) return e;
          return {
            ...e,
            title: patch.title ?? e.title,
            start: patch.start ?? e.start,
            end: patch.end ?? e.end,
          };
        }),
      );

      // Optional: update the rendered instance immediately (nice UX)
      const api = this.calendarApi();
      if (!api) return;
      const live = api.getEventById(patch.id);
      if (!live) return;

      if (patch.title != null) live.setProp('title', patch.title);
      if (patch.start != null || patch.end != null) {
        live.setDates(
          (patch.start ?? live.start?.toISOString() ?? '') as any,
          (patch.end ?? live.end?.toISOString() ?? '') as any,
        );
      }
    };

    const isDraft = id.startsWith('tmp-');
    const closeWithCleanup = (result?: { action: 'save' | 'cancel' }) => {
      if (isDraft && result?.action !== 'save') {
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
      ],
      closeWithCleanup,
    );
  }

  private openPopover<T>(
    sourceElement: HTMLElement,
    component: ComponentType<T>,
    extraProviders: ProviderSpec[],
    closeOverride?: (result?: WorklogPopoverCloseResult) => void,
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

    const closeFn: (result?: WorklogPopoverCloseResult) => void =
      closeOverride ?? (() => this.closePopover());

    overlayRef.backdropClick().subscribe(() => closeFn({ action: 'cancel' }));
    overlayRef.keydownEvents().subscribe((e) => {
      if (e.key === 'Escape') closeFn({ action: 'cancel' });
    });

    const portalInjector = Injector.create({
      parent: this.injector,
      providers: [...extraProviders, { provide: WORKLOG_POPOVER_CLOSE, useValue: closeFn }],
    });

    overlayRef.attach(new ComponentPortal(component, null, portalInjector));
  }

  private closePopover() {
    this.overlayRef?.dispose();
    this.overlayRef = null;
  }
}
