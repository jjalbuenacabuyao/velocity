import { DateTime } from 'luxon';

function toDateTime(date: string | Date | DateTime): DateTime {
  if (typeof date === 'string') return DateTime.fromISO(date);

  return date instanceof Date ? DateTime.fromJSDate(date) : date;
}

/** "Dec 25", with its year when that isn't this one. */
export function shortDate(value: string | Date | DateTime): string {
  const date = toDateTime(value);

  return date.toFormat(
    date.year === DateTime.now().year ? 'MMM d' : 'MMM d, yyyy',
  );
}

/** "Dec 25", or "Dec 25 ’27" when its year isn't this one. */
export function compactDate(value: string | Date | DateTime): string {
  const date = toDateTime(value);

  return date.toFormat(
    date.year === DateTime.now().year ? 'MMM d' : 'MMM d ’yy',
  );
}

/** "Friday, Dec 25", with its year when that isn't this one. */
export function shortDateWithWeekday(value: string | Date | DateTime): string {
  return `${toDateTime(value).toFormat('cccc')}, ${shortDate(value)}`;
}

/** "Jan 7 – Jan 20, 2027": a year that both dates share is written once. */
export function shortDateRange(
  start: string | Date | DateTime,
  end: string | Date | DateTime,
): string {
  const from = toDateTime(start);
  const sameYear = from.year === toDateTime(end).year;

  return `${sameYear ? from.toFormat('MMM d') : shortDate(from)} – ${shortDate(end)}`;
}
