import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { Editor } from '@_shared/editor/editor';
import {
  WORKLOG_FORM_DATA,
  WORKLOG_FORM_UPDATE,
  WORKLOG_POPOVER_CLOSE,
  WORKLOG_POPOVER_REPOSITION,
} from '@_shared/worklog/injection-tokens';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MAT_DATE_FORMATS, MatDateFormats, provideNativeDateAdapter } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatTimepickerModule } from '@angular/material/timepicker';
import { form, FormField, required, validate } from '@angular/forms/signals';
import { A11yModule } from '@angular/cdk/a11y';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { WorklogFormMutations } from './_data/worklog-form-mutations';
import {
  addDays,
  addHours,
  coerceDate,
  dayKey,
  startOfDay,
  withDateKeepingTime,
} from './worklog-form-utils';

const CUSTOM_DATE_TIME_FORMATS: MatDateFormats = {
  parse: {
    dateInput: { weekday: 'long', month: 'long', day: 'numeric' },
    timeInput: { hour: 'numeric', minute: '2-digit' },
  },
  display: {
    dateInput: { weekday: 'long', month: 'long', day: 'numeric' },
    timeInput: { hour: 'numeric', minute: '2-digit' },
    timeOptionLabel: { hour: 'numeric', minute: '2-digit' },
    monthYearLabel: { month: 'long', year: 'numeric' },
    dateA11yLabel: { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' },
    monthYearA11yLabel: { year: 'numeric', month: 'long' },
  },
};

function isValidDate(d: Date | null | undefined): d is Date {
  return d instanceof Date && !Number.isNaN(d.getTime());
}

function toHHmm(d: Date): string {
  if (!isValidDate(d)) return '00:00';

  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

@Component({
  selector: 'vel-worklog-form',
  imports: [
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatDatepickerModule,
    MatTimepickerModule,
    FormField,
    A11yModule,
    Editor,
    MatCheckboxModule,
  ],
  templateUrl: './worklog-form.html',
  styleUrl: './worklog-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    provideNativeDateAdapter(),
    { provide: MAT_DATE_FORMATS, useValue: CUSTOM_DATE_TIME_FORMATS },
  ],
})
export class WorklogForm {
  readonly event = inject(WORKLOG_FORM_DATA);
  private readonly close = inject(WORKLOG_POPOVER_CLOSE);
  private readonly update = inject(WORKLOG_FORM_UPDATE);
  private readonly repositionPopover = inject(WORKLOG_POPOVER_REPOSITION);
  private readonly mutations = inject(WorklogFormMutations);
  private readonly worklogId = this.event.extendedProps?.['id'] as number | undefined;
  private readonly savedStartDate = coerceDate(
    this.event.extendedProps?.['savedStartDate'] ?? this.event.start,
    new Date(),
  );
  private readonly savedEndDate = coerceDate(
    this.event.extendedProps?.['savedEndDate'] ?? this.event.end,
    this.event.allDay
      ? addDays(startOfDay(this.savedStartDate), 1)
      : addHours(this.savedStartDate, 1),
  );
  private readonly initialWorkLogState = {
    title: this.event.title ?? '',
    startTime: this.savedStartDate.getTime(),
    endTime: this.savedEndDate.getTime(),
    description: this.event.extendedProps?.['description'] ?? '',
    isAllDay: this.event.allDay,
  };

  readonly lastEdited = signal<'start' | 'end'>('start');
  protected readonly dialogTitle = this.worklogId ? 'Edit Worklog' : 'Create Worklog';

  readonly workLogModel = signal({
    title: this.event.title ?? '',
    startDate: new Date(this.savedStartDate),
    endDate: new Date(this.savedEndDate),
    description: this.event.extendedProps?.['description'] ?? '',
    isAllDay: this.event.allDay ?? false,
  });

  readonly workLogForm = form(this.workLogModel, (schemaPath) => {
    required(schemaPath.title, { message: 'Title is required' });
    required(schemaPath.startDate, { message: 'Start date is required' });
    required(schemaPath.endDate, { message: 'End date is required' });
    validate(schemaPath.startDate, ({ value, valueOf }) => {
      const start = value();
      const end = valueOf(schemaPath.endDate);

      if (!isValidDate(start) || !isValidDate(end)) {
        return {
          kind: 'invalidStartDate',
          message: 'Start date must be valid.',
        };
      }

      if (start.getTime() > end.getTime()) {
        return {
          kind: 'startAfterEnd',
          message: 'Start time must be before or equal to end time.',
        };
      }
      return null;
    });
    validate(schemaPath.endDate, ({ value, valueOf }) => {
      const end = value();
      const start = valueOf(schemaPath.startDate);

      if (!isValidDate(end) || !isValidDate(start)) {
        return {
          kind: 'invalidEndDate',
          message: 'End date must be valid.',
        };
      }

      if (end.getTime() < start.getTime()) {
        return {
          kind: 'endBeforeStart',
          message: 'End time must be after or equal to start time.',
        };
      }
      return null;
    });
  });

  readonly endMin = computed(() => toHHmm(this.workLogModel().startDate));
  readonly startMax = computed(() => toHHmm(this.workLogModel().endDate));
  private readonly prevStart = signal(new Date(this.workLogModel().startDate));
  private readonly prevIsAllDay = signal(this.workLogModel().isAllDay);
  private readonly prevPopoverPlacement = signal({
    startTime: this.workLogModel().startDate.getTime(),
    endTime: this.workLogModel().endDate.getTime(),
    isAllDay: this.workLogModel().isAllDay,
  });

  private readonly addWorklogMutation = this.mutations.addWorklogMutation(() =>
    this.close({ action: 'save' }),
  );
  private readonly updateWorklogMutation = this.mutations.updateWorklogMutation(() =>
    this.close({ action: 'save' }),
  );

  private readonly hasChanges = computed(() => {
    const model = this.workLogModel();

    return (
      model.title !== this.initialWorkLogState.title ||
      model.startDate.getTime() !== this.initialWorkLogState.startTime ||
      model.endDate.getTime() !== this.initialWorkLogState.endTime ||
      model.description !== this.initialWorkLogState.description ||
      model.isAllDay !== this.initialWorkLogState.isAllDay
    );
  });

  protected readonly isSaveDisabled = computed(
    () =>
      this.workLogForm().invalid() ||
      !this.hasChanges() ||
      this.addWorklogMutation.isPending() ||
      this.updateWorklogMutation.isPending(),
  );

  private readonly normalizeOnStartDayChange = effect(() => {
    const m = this.workLogModel();
    if (!isValidDate(m.startDate) || !isValidDate(m.endDate)) return;

    const prevStart = this.prevStart();
    const prevStartDay = dayKey(prevStart);
    const currStartDay = dayKey(m.startDate);

    let nextStart = m.startDate;
    let nextEnd = m.endDate;

    if (currStartDay !== prevStartDay) {
      nextStart = withDateKeepingTime(prevStart, m.startDate);
      nextEnd = withDateKeepingTime(m.endDate, nextStart);
    }

    const startChanged = nextStart.getTime() !== m.startDate.getTime();
    const endChanged = nextEnd.getTime() !== m.endDate.getTime();

    if (startChanged || endChanged) {
      this.workLogModel.update((x) => ({
        ...x,
        startDate: nextStart,
        endDate: nextEnd,
      }));
    }

    const snapshot = startChanged ? nextStart : m.startDate;
    if (snapshot.getTime() !== prevStart.getTime()) {
      this.prevStart.set(new Date(snapshot));
    }
  });

  private readonly restoreSavedRangeOnAllDayToggle = effect(() => {
    const model = this.workLogModel();
    const prevIsAllDay = this.prevIsAllDay();

    if (model.isAllDay === prevIsAllDay) return;

    this.prevIsAllDay.set(model.isAllDay);

    if (!this.worklogId) return;

    this.workLogModel.update((current) => ({
      ...current,
      startDate: new Date(this.savedStartDate),
      endDate: new Date(this.savedEndDate),
    }));
  });

  private readonly _syncToCalendar = effect(() => {
    const m = this.workLogModel();
    if (!isValidDate(m.startDate) || !isValidDate(m.endDate)) return;

    const nextPlacement = {
      startTime: m.startDate.getTime(),
      endTime: m.endDate.getTime(),
      isAllDay: m.isAllDay,
    };
    const prevPlacement = this.prevPopoverPlacement();
    const placementChanged =
      nextPlacement.startTime !== prevPlacement.startTime ||
      nextPlacement.endTime !== prevPlacement.endTime ||
      nextPlacement.isAllDay !== prevPlacement.isAllDay;

    this.update({
      id: this.event.id!,
      title: m.title,
      start: m.startDate.toISOString(),
      end: m.endDate.toISOString(),
      isAllDay: m.isAllDay,
    });

    if (!placementChanged) return;

    this.prevPopoverPlacement.set(nextPlacement);
    queueMicrotask(() => this.repositionPopover());
  });

  cancel() {
    this.close({ action: 'cancel' });
  }

  protected updateDescription(description: string) {
    this.workLogModel.update((prev) => ({
      ...prev,
      description,
    }));
  }

  save(event: Event) {
    event.preventDefault();
    if (this.workLogForm().invalid()) {
      this.workLogForm().markAsTouched();
      return;
    }

    const model = this.workLogModel();
    if (!isValidDate(model.startDate) || !isValidDate(model.endDate)) {
      this.workLogForm().markAsTouched();
      return;
    }

    if (this.worklogId) {
      this.updateWorklogMutation.mutate({
        id: this.worklogId,
        title: model.title,
        startDate: model.startDate.toISOString(),
        endDate: model.endDate.toISOString(),
        description: model.description,
        isAllDay: model.isAllDay,
      });
      return;
    }

    this.addWorklogMutation.mutate({
      title: model.title,
      startDate: model.startDate.toISOString(),
      endDate: model.endDate.toISOString(),
      description: model.description,
      isAllDay: model.isAllDay,
    });
  }
}
