import { Component, computed, effect, inject, signal } from '@angular/core';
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
import { WorkLogRepo } from '../../data/work-log-repo';
import { injectMutation, QueryClient } from '@tanstack/angular-query-experimental';
import { WorkLog } from '../../../../core/types';
import { QueryKeys } from '../../store/query-keys';
import { A11yModule } from '@angular/cdk/a11y';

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
    A11yModule,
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
  private readonly queryClient = inject(QueryClient);
  private readonly workLogRepo = inject(WorkLogRepo);
  private readonly queryKeyStore = inject(QueryKeys);

  readonly lastEdited = signal<'start' | 'end'>('start');

  readonly workLogModel = signal({
    title: this.event.title ?? '',
    startDate: new Date(this.event.start as any),
    endDate: new Date(this.event.end as any),
    description: this.event.extendedProps?.['description'] ?? '',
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

  mutation = injectMutation(() => ({
    mutationFn: (workLog: Partial<WorkLog>) => this.workLogRepo.createWorkLog(workLog),
    onSuccess: (data, variables, onMutateResult, context) => {
      const prevWorkLogs = this.queryClient.getQueryData(this.queryKeyStore.workLogQueryKey());
      context.client.setQueryData(this.queryKeyStore.workLogQueryKey(), (old: any) => [
        ...old,
        data,
      ]);
      this.close({ action: 'save' });
      return { prevWorkLogs };
    },
    onSettled: (data, error, variables, onMutateResult, context) => {
      context.client.invalidateQueries({ queryKey: this.queryKeyStore.workLogQueryKey() });
    },
  }));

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

  save(event: Event) {
    event.preventDefault();
    if (this.workLogForm().invalid()) {
      this.workLogForm().markAsTouched();
      return;
    }

    const model = this.workLogModel();
    this.mutation.mutate({
      title: model.title,
      startDate: model.startDate.toISOString(),
      endDate: model.endDate.toISOString(),
      description: model.description,
      userId: 1, // TODO: get from auth context
    });
  }
}
