import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatExpansionModule } from '@angular/material/expansion';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { WorklogQueries } from '@core/queries';
import { Loader } from '@_shared/loader/loader';
import { WorkLog } from '@core/types';
import { getDurationBetween } from '@_shared/time-utils';
import { WorklogCalendarPopoverService } from '@_shared/worklog/worklog-calendar-popover';
import { EventInput } from '@fullcalendar/core';
import { EventImpl } from '@fullcalendar/core/internal';
import { ConnectedPosition } from '@angular/cdk/overlay';

const LIST_ITEM_POSITIONS: ConnectedPosition[] = [
  { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 8 },
  { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -8 },
];

const ADD_BUTTON_POSITIONS: ConnectedPosition[] = [
  { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 8 },
  { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom', offsetY: -8 },
];

@Component({
  selector: 'vel-scrumsheet-list',
  imports: [
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatTooltipModule,
    MatExpansionModule,
    DatePipe,
    Loader,
  ],
  templateUrl: './scrumsheet-list.html',
  styleUrl: './scrumsheet-list.css',
  host: { class: 'block h-full' },
  providers: [WorklogCalendarPopoverService],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScrumsheetList {
  private readonly worklogQueries = inject(WorklogQueries);
  private readonly popoverService = inject(WorklogCalendarPopoverService);

  readonly calendarDate = input.required<Date>();
  readonly preferredView = input.required<'day' | 'week'>();

  readonly dateRange = computed(() => {
    const date = this.calendarDate();
    const view = this.preferredView();

    if (view === 'day') {
      const start = new Date(date);
      start.setHours(0, 0, 0, 0);
      const end = new Date(date);
      end.setHours(23, 59, 59, 999);
      return { start: start.toISOString(), end: end.toISOString() };
    } else {
      const day = date.getDay();
      const start = new Date(date);
      start.setDate(date.getDate() - day);
      start.setHours(0, 0, 0, 0);

      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      end.setHours(23, 59, 59, 999);

      return { start: start.toISOString(), end: end.toISOString() };
    }
  });

  readonly workLogsQuery = injectQuery(() => {
    const { start, end } = this.dateRange();
    return this.worklogQueries.mineByDateRange(start, end);
  });

  readonly groupedWorkLogs = computed(() => {
    const logs = this.workLogsQuery.data() ?? [];
    const { start, end } = this.dateRange();
    
    const startDate = new Date(start);
    const endDate = new Date(end);
    
    const groups: { date: string; logs: WorkLog[] }[] = [];
    
    // Generate all dates in the range
    const currentDate = new Date(startDate);
    while (currentDate <= endDate) {
      groups.push({ date: currentDate.toDateString(), logs: [] });
      currentDate.setDate(currentDate.getDate() + 1);
    }

    // Assign logs to their respective groups
    logs.forEach((log) => {
      const dateStr = new Date(log.startDate).toDateString();
      const group = groups.find((g) => g.date === dateStr);
      if (group) {
        group.logs.push(log);
      }
    });

    // Sort logs within each group
    groups.forEach((group) => {
      group.logs.sort(
        (a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime(),
      );
    });

    return groups;
  });

  getDuration(log: WorkLog) {
    return getDurationBetween(new Date(log.startDate), new Date(log.endDate));
  }

  isSameDay(dateStr: string) {
    return new Date(dateStr).toDateString() === this.calendarDate().toDateString();
  }

  openWorkLogDetails(log: WorkLog, event: MouseEvent) {
    const sourceElement = event.currentTarget as HTMLElement;
    
    const mockEvent = {
      id: String(log.id),
      title: log.title,
      start: new Date(log.startDate),
      end: new Date(log.endDate),
      allDay: log.isAllDay,
      extendedProps: {
        id: log.id,
        description: log.description,
        savedStartDate: log.startDate,
        savedEndDate: log.endDate,
      },
      startStr: log.startDate,
      endStr: log.endDate,
    } as unknown as EventImpl;

    this.popoverService.openWorkLogDetailsPopover(
      mockEvent,
      sourceElement,
      {
        canManage: true,
        openForm: (workLog, nextSourceElement) =>
          this.openWorkLogFormPopover(workLog, nextSourceElement),
        duplicate: (workLog) => this.duplicateWorkLog(workLog),
      },
      LIST_ITEM_POSITIONS,
    );
  }

  private duplicateWorkLog(workLog: EventInput) {
     const newWorkLog: EventInput = {
       ...workLog,
       id: `tmp-${crypto.randomUUID()}`,
     };
     this.openWorkLogFormPopover(newWorkLog, document.body); 
  }

  openWorkLogFormPopover(
    workLog: EventInput,
    sourceElement: HTMLElement,
    positions: ConnectedPosition[] = LIST_ITEM_POSITIONS,
  ) {
    this.popoverService.openWorkLogFormPopover(
      workLog,
      sourceElement,
      {
        // eslint-disable-next-line @typescript-eslint/no-empty-function
        updateDraft: () => {},
        onClose: () => {
          this.workLogsQuery.refetch();
        },
        reposition: () => this.popoverService.repositionPopover(),
      },
      positions,
    );
  }

  addNewWorkLog(event: MouseEvent, dateStr: string) {
    const baseDate = new Date(dateStr);
    const start = new Date(baseDate);
    start.setHours(9, 0, 0, 0); // Default to 9 AM on the specific date
    const end = new Date(start);
    end.setHours(start.getHours() + 1);

    const newWorkLog: EventInput = {
      id: `tmp-${crypto.randomUUID()}`,
      title: '',
      start: start.toISOString(),
      end: end.toISOString(),
      allDay: false,
      extendedProps: {
        description: '',
        savedStartDate: start.toISOString(),
        savedEndDate: end.toISOString(),
      },
    };

    this.openWorkLogFormPopover(
      newWorkLog,
      event.currentTarget as HTMLElement,
      ADD_BUTTON_POSITIONS,
    );
  }
}
