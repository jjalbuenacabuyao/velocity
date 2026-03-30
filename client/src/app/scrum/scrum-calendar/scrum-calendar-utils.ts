import { FullCalendarComponent } from '@fullcalendar/angular';
import { EventImpl } from '@fullcalendar/core/internal';
import { WorkLog } from '@core/types';

export function clipToSelectedDay(workLog: WorkLog, start: Date, end: Date) {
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

export function withColumnDate(source: Date, targetDate: Date) {
  const next = new Date(source);
  next.setFullYear(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate());
  return next;
}

export function startOfDay(date: Date) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

export function endOfDay(date: Date) {
  const next = new Date(date);
  next.setHours(23, 59, 59, 999);
  return next;
}

export function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function dayOffset(date: Date, from: Date) {
  return dayStamp(date) - dayStamp(from);
}

export function dayStamp(date: Date) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}

export function dayKey(date: Date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');

  return `${year}-${month}-${day}`;
}

export function findRenderedEvent(calendar: FullCalendarComponent | undefined, id: string) {
  return (calendar?.getApi().getEventById(id) as EventImpl | null) ?? null;
}
