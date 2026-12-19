const CALENDAR_DATE_FIELDS = new Set(['startDate', 'dueDate', 'endDate']);

// A start, due or end date is a day, not a moment. The server sends it as
// midnight UTC, which reads as the day before anywhere west of Greenwich, so the
// time is dropped as the data arrives.
export function withCalendarDates<T>(data: T): T {
  if (Array.isArray(data)) return data.map(withCalendarDates) as T;
  if (data?.constructor !== Object) return data;

  return Object.fromEntries(
    Object.entries(data).map(([key, value]) => [
      key,
      CALENDAR_DATE_FIELDS.has(key) && typeof value === 'string'
        ? value.slice(0, 10)
        : withCalendarDates(value),
    ]),
  ) as T;
}
