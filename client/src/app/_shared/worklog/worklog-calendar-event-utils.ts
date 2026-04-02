function coerceDate(value: unknown) {
  if (!value) return null;

  const next = value instanceof Date ? new Date(value) : new Date(value as string | number);
  return Number.isNaN(next.getTime()) ? null : next;
}

function startOfDay(date: Date) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function getPreviewEventRange(
  start: unknown,
  end: unknown,
  allDay: boolean,
) {
  const nextStart = coerceDate(start);
  const nextEnd = coerceDate(end);

  if (!nextStart || !nextEnd) {
    return {
      start: typeof start === 'string' ? start : undefined,
      end: typeof end === 'string' ? end : undefined,
    };
  }

  if (!allDay) {
    return {
      start: nextStart.toISOString(),
      end: nextEnd.toISOString(),
    };
  }

  const normalizedStart = startOfDay(nextStart);

  return {
    start: normalizedStart.toISOString(),
    end: addDays(normalizedStart, 1).toISOString(),
  };
}
