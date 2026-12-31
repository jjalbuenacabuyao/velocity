import { DateTime } from 'luxon';
import { Issue, UpdateIssueRequest } from '@_shared/types';

export type CalendarSpan = 'month' | 'week';

type IssueDates = Pick<Issue, 'startDate' | 'dueDate'>;

function addDays(day: string, days: number): string {
  return DateTime.fromISO(day).plus({ days }).toISODate()!;
}

/** Where an issue is drawn. FullCalendar's end is the day after the last one. */
export function eventDates({ startDate, dueDate }: IssueDates) {
  const start = (startDate ?? dueDate)!;
  const last = dueDate && dueDate > start ? dueDate : start;

  return { start, end: addDays(last, 1) };
}

/** An issue dragged to other days keeps its length, and the dates it has. */
export function datesAfterMove(
  { startDate, dueDate }: IssueDates,
  from: string,
  to: string,
): UpdateIssueRequest {
  const { days } = DateTime.fromISO(to).diff(DateTime.fromISO(from), 'days');

  return {
    ...(startDate && { startDate: addDays(startDate, days) }),
    ...(dueDate && { dueDate: addDays(dueDate, days) }),
  };
}

/** An issue dragged by an edge takes the days it now covers. */
export function datesAfterResize(
  issue: IssueDates,
  start: string,
  end: string,
): UpdateIssueRequest {
  const dueDate = addDays(end, -1);

  return {
    ...(start !== issue.startDate && { startDate: start }),
    ...(dueDate !== issue.dueDate && { dueDate }),
  };
}

export function readDay(value: string | string[] | undefined): string | null {
  const day = Array.isArray(value) ? value[0] : value;

  return day ? DateTime.fromISO(day).toISODate() : null;
}

/** The month, week or day `step` away, or null for the one today is in. */
export function dayAfterStep(
  shown: string | null,
  span: CalendarSpan | 'day',
  step: number,
): string | null {
  const now = DateTime.now();
  const next = (shown ? DateTime.fromISO(shown) : now)
    .startOf(span)
    .plus({ [span]: step });

  return next.hasSame(now, span) ? null : next.toISODate();
}
