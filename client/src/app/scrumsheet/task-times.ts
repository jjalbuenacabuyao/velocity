import { DateTime } from 'luxon';
import { ScrumTask } from '@_shared/types';

export type TimeSpan = Pick<ScrumTask, 'startsAt' | 'endsAt' | 'isAllDay'>;

/** When a task is, the way its form asks for it. */
export type TaskTimes = {
  day: string | null;
  /** The time and length are then only kept for when it is unticked. */
  isAllDay: boolean;
  /** HH:mm. */
  start: string;
  minutes: number;
};

function startOf({ day, start }: Pick<TaskTimes, 'day' | 'start'>) {
  const at = day && start ? DateTime.fromISO(`${day}T${start}`) : null;

  return at?.isValid ? at : null;
}

/** The date of an all-day task, which is the same in every time zone. */
export function allDayDate({ startsAt }: Pick<TimeSpan, 'startsAt'>): string {
  return startsAt.slice(0, 10);
}

export function allDaySpan(day: string): TimeSpan {
  const start = DateTime.fromISO(day, { zone: 'utc' });

  return {
    startsAt: start.toISO()!,
    endsAt: start.plus({ days: 1 }).toISO()!,
    isAllDay: true,
  };
}

export function toTaskTimes(span: TimeSpan): TaskTimes {
  if (span.isAllDay) {
    return { ...defaultTimes(allDayDate(span)), isAllDay: true };
  }

  const { startsAt, endsAt } = span;
  const start = DateTime.fromISO(startsAt);

  return {
    day: start.toISODate(),
    isAllDay: false,
    start: start.toFormat('HH:mm'),
    minutes: minutesBetween(start, DateTime.fromISO(endsAt)),
  };
}

export function toTimeSpan(times: TaskTimes): TimeSpan | null {
  if (times.isAllDay) return times.day ? allDaySpan(times.day) : null;

  const start = startOf(times);

  return (
    start && {
      startsAt: start.toUTC().toISO()!,
      endsAt: start.plus({ minutes: times.minutes }).toUTC().toISO()!,
      isAllDay: false,
    }
  );
}

export function isOver(times: TaskTimes): boolean {
  const end = times.isAllDay
    ? times.day && DateTime.fromISO(times.day).plus({ days: 1 })
    : startOf(times)?.plus({ minutes: times.minutes });

  return !!end && end <= DateTime.now();
}

export function endOf(times: TaskTimes) {
  const start = startOf(times);
  const end = start?.plus({ minutes: times.minutes });

  return end
    ? { time: end.toFormat('HH:mm'), isNextDay: !end.hasSame(start!, 'day') }
    : { time: '', isNextDay: false };
}

/** The minutes to a time of day, on the next day if it isn't after the start. */
export function minutesUntil(times: TaskTimes, end: string): number | null {
  const start = startOf(times);
  if (!start || !end) return null;

  const sameDay = DateTime.fromISO(`${times.day}T${end}`);
  if (sameDay.hasSame(start, 'minute')) return null;

  return minutesBetween(
    start,
    sameDay > start ? sameDay : sameDay.plus({ days: 1 }),
  );
}

function minutesBetween(from: DateTime, to: DateTime): number {
  return Math.round(to.diff(from, 'minutes').minutes);
}

/** "1h 30m". */
function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;

  return (
    [hours && `${hours}h`, rest && `${rest}m`].filter(Boolean).join(' ') || '0m'
  );
}

/** "Wed, Dec 30, 9:00 AM – 10:30 AM (1h 30m)", or "Wed, Dec 30, all day". */
export function describeTimes(span: TimeSpan): string {
  const day = { weekday: 'short', month: 'short', day: 'numeric' } as const;
  const time = { hour: 'numeric', minute: '2-digit' } as const;
  if (span.isAllDay) {
    const date = DateTime.fromISO(allDayDate(span));

    return `${date.toLocaleString(day)}, all day`;
  }

  const start = DateTime.fromISO(span.startsAt);
  const end = DateTime.fromISO(span.endsAt);
  const until = end.toLocaleString(
    end.hasSame(start, 'day') ? time : { ...day, ...time },
  );

  return `${start.toLocaleString({ ...day, ...time })} – ${until} (${formatDuration(minutesBetween(start, end))})`;
}

function quarterHour(now: DateTime): DateTime {
  return now.startOf('hour').plus({
    minutes: Math.floor(now.minute / 15) * 15,
  });
}

/** An hour from now, or on the morning of `day` if one is given. */
export function defaultTimes(day: string | null): TaskTimes {
  const start = day
    ? DateTime.fromISO(day).set({ hour: 9 })
    : quarterHour(DateTime.now());

  return {
    day: start.toISODate(),
    isAllDay: false,
    start: start.toFormat('HH:mm'),
    minutes: 60,
  };
}
