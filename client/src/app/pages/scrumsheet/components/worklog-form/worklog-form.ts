import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import {
  WORKLOG_FORM_DATA,
  WORKLOG_FORM_UPDATE,
  WORKLOG_POPOVER_CLOSE,
} from '../../injection-tokens';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MAT_DATE_FORMATS, MatDateFormats, provideNativeDateAdapter } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatTimepickerModule } from '@angular/material/timepicker';
import { form, FormField, required, validate } from '@angular/forms/signals';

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

function toHHmm(d: Date): string {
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
  ],
  templateUrl: './worklog-form.html',
  styleUrl: './worklog-form.scss',
  providers: [
    provideNativeDateAdapter(),
    { provide: MAT_DATE_FORMATS, useValue: CUSTOM_DATE_TIME_FORMATS },
  ],
})
export class WorklogForm {
  readonly event = inject(WORKLOG_FORM_DATA);
  private readonly close = inject(WORKLOG_POPOVER_CLOSE);
  private readonly update = inject(WORKLOG_FORM_UPDATE);

  readonly lastEdited = signal<'start' | 'end'>('start');

  readonly workLogModel = signal({
    title: this.event.title ?? '',
    startDate: new Date(this.event.start as any),
    endDate: new Date(this.event.end as any),
    description: this.event.extendedProps?.['description'] ?? "",
  });

  readonly workLogForm = form(this.workLogModel, (schemaPath) => {
    required(schemaPath.title, { message: 'Title is required' });
    required(schemaPath.startDate, { message: 'Start date is required' });
    required(schemaPath.endDate, { message: 'End date is required' });
    validate(schemaPath.startDate, ({ value, valueOf }) => {
      const start = value();
      const end = valueOf(schemaPath.endDate);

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

  readonly _syncToCalendar = effect(() => {
    const m = this.workLogModel();
    this.update({
      id: this.event.id!,
      title: m.title,
      start: m.startDate.toISOString(),
      end: m.endDate.toISOString(),
    });
  });

  cancel() {
    this.close({ action: 'cancel' });
  }

  save() {
    this.close({ action: 'save' });
  }
}
