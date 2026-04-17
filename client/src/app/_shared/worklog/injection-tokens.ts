import { InjectionToken } from '@angular/core';
import { EventInput } from '@fullcalendar/core/index.js';
import { EventImpl } from '@fullcalendar/core/internal';
import { WorkLog } from '@core/types';

export type WorklogPopoverCloseResult = {
  action: 'save' | 'cancel';
  workLog?: WorkLog;
};
export type WorklogDraftPatch = {
  id: string;
  title?: string;
  start?: string; // ISO
  end?: string; // ISO
  isAllDay?: boolean;
};

export const WORKLOG_POPOVER_DATA = new InjectionToken<EventImpl>('WORKLOG_POPOVER_DATA');
export const WORKLOG_FORM_DATA = new InjectionToken<EventInput>('WORLOG_FORM_DATA');
export const WORKLOG_FORM_UPDATE = new InjectionToken<(patch: WorklogDraftPatch) => void>(
  'WORKLOG_FORM_UPDATE',
);
export const WORKLOG_POPOVER_REPOSITION = new InjectionToken<() => void>(
  'WORKLOG_POPOVER_REPOSITION',
);
export const WORKLOG_POPOVER_CLOSE = new InjectionToken<
  (result?: WorklogPopoverCloseResult) => void
>('WORKLOG_POPOVER_CLOSE');
export const WORKLOG_POPOVER_EDIT = new InjectionToken<() => void>('WORKLOG_POPOVER_EDIT');
export const WORKLOG_POPOVER_DUPLICATE = new InjectionToken<() => void>(
  'WORKLOG_POPOVER_DUPLICATE',
);
export const WORKLOG_POPOVER_CAN_MANAGE = new InjectionToken<boolean>(
  'WORKLOG_POPOVER_CAN_MANAGE',
);
