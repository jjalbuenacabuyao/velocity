import { DateTime } from 'luxon';
import { ScrumRepeat, ScrumTask } from '@_shared/types';
import { shortDate } from '@_shared/utils/short-date';

export const EVERY_WEEKDAY = [1, 2, 3, 4, 5];

export const MOST_WEEKS = 12;

export function localTimeZone(): string {
  return DateTime.local().zoneName;
}

/** From 1, a Monday, to 7. */
export function weekdayOf(day: string): number {
  return DateTime.fromISO(day).weekday;
}

export function weekdayName(
  weekday: number,
  length: 'long' | 'short' = 'long',
): string {
  // Any Monday, and the days after it.
  return DateTime.local(2001, 1, weekday).toLocaleString({ weekday: length });
}

export function sameWeekdays(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((weekday) => b.includes(weekday));
}

export function sameRepeat(
  a: ScrumRepeat | null,
  b: ScrumRepeat | null,
): boolean {
  if (!a || !b) return a === b;

  return (
    a.weeks === b.weeks &&
    a.endsOn === b.endsOn &&
    sameWeekdays(a.weekdays, b.weekdays)
  );
}

/**
 * Whether a move to `day` can only be for this one. One that repeats on several
 * weekdays has no other day for the later ones to move to.
 */
export function movesAlone({ series }: ScrumTask, from: string, day: string) {
  return !!series && series.weekdays.length > 1 && from !== day;
}

/** The first day that the task repeats on, from `day`. */
export function firstDay({ weekdays }: ScrumRepeat, day: string): string {
  const from = DateTime.fromISO(day);
  const wait = weekdays.map((weekday) => (weekday - from.weekday + 7) % 7);

  return from.plus({ days: Math.min(...wait) }).toISODate()!;
}

/** "Repeats every 2 weeks on Mon and Wed until Jan 31". */
export function describeRepeat({
  weekdays,
  weeks,
  endsOn,
}: ScrumRepeat): string {
  const isWeekday = weeks === 1 && sameWeekdays(weekdays, EVERY_WEEKDAY);
  const names = weekdays.map((weekday) =>
    weekdayName(weekday, weekdays.length > 1 ? 'short' : 'long'),
  );
  const often = isWeekday
    ? 'every weekday'
    : weekdays.length === 7 && weeks === 1
      ? 'every day'
      : `${weeks === 1 ? 'every week' : `every ${weeks} weeks`} on ${new Intl.ListFormat('en').format(names)}`;

  return `Repeats ${often}${endsOn ? ` until ${shortDate(endsOn)}` : ''}`;
}
