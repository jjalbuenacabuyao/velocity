import { DateTime } from 'luxon';
import {
  DATE_BUCKET_VALUE_PREFIX,
  QUARTER_VALUE_PREFIX,
  RANGE_VALUE_PREFIX,
} from '@_shared/types';

export const DATE_BUCKETS: { id: string; label: string }[] = [
  { id: 'date:overdue', label: 'Overdue' },
  { id: 'date:today', label: 'Today' },
  { id: 'date:week', label: 'This week' },
  { id: 'date:later', label: 'Later' },
  { id: 'date:none', label: 'No date' },
];

export function dateBucketKey(iso: string | null): string {
  if (!iso) return 'date:none';

  const date = DateTime.fromISO(iso).startOf('day');
  if (!date.isValid) return 'date:none';

  const today = DateTime.now().startOf('day');
  if (date < today) return 'date:overdue';
  if (date.equals(today)) return 'date:today';
  if (date <= today.endOf('week')) return 'date:week';

  return 'date:later';
}

export function quarterKey(iso: string | null): string | null {
  if (!iso) return null;

  const date = DateTime.fromISO(iso);
  if (!date.isValid) return null;

  return `${date.year}-Q${date.quarter}`;
}

export function parseRangeToken(
  token: string,
): { from: DateTime; to: DateTime } | null {
  if (!token.startsWith(RANGE_VALUE_PREFIX)) return null;

  const [rawFrom, rawTo] = token.slice(RANGE_VALUE_PREFIX.length).split('..');
  const from = DateTime.fromISO(rawFrom ?? '').startOf('day');
  const to = DateTime.fromISO(rawTo ?? '').endOf('day');
  if (!from.isValid || !to.isValid) return null;

  return { from, to };
}

export function buildRangeToken(fromIso: string, toIso: string): string {
  return `${RANGE_VALUE_PREFIX}${fromIso}..${toIso}`;
}

export function matchesDateValue(iso: string | null, token: string): boolean {
  if (token.startsWith(DATE_BUCKET_VALUE_PREFIX)) {
    return dateBucketKey(iso) === token;
  }

  if (token.startsWith(RANGE_VALUE_PREFIX)) {
    if (!iso) return false;
    const range = parseRangeToken(token);
    if (!range) return false;

    const date = DateTime.fromISO(iso).startOf('day');
    return date.isValid && date >= range.from && date <= range.to;
  }

  return false;
}

export function matchesQuarterValue(
  dueDateIso: string | null,
  token: string,
): boolean {
  if (!token.startsWith(QUARTER_VALUE_PREFIX)) return false;
  const key = quarterKey(dueDateIso);
  return key !== null && key === token.slice(QUARTER_VALUE_PREFIX.length);
}

export function quarterOptionsWindow(): { id: string; label: string }[] {
  const start = DateTime.now().startOf('quarter').minus({ quarters: 1 });

  return Array.from({ length: 6 }, (_, offset) => {
    const quarter = start.plus({ quarters: offset });
    return {
      id: `${QUARTER_VALUE_PREFIX}${quarter.year}-Q${quarter.quarter}`,
      label: `Q${quarter.quarter} ${quarter.year}`,
    };
  });
}
