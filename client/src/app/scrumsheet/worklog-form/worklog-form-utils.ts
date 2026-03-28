export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export function withDateKeepingTime(target: Date, source: Date): Date {
  const next = new Date(target);
  next.setFullYear(source.getFullYear(), source.getMonth(), source.getDate());
  return next;
}

export function coerceDate(value: unknown, fallback: Date): Date {
  const next =
    value instanceof Date ? new Date(value) : new Date((value ?? fallback) as string | number);
  return Number.isNaN(next.getTime()) ? new Date(fallback) : next;
}

export function startOfDay(date: Date): Date {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function addHours(date: Date, hours: number): Date {
  const next = new Date(date);
  next.setHours(next.getHours() + hours);
  return next;
}
