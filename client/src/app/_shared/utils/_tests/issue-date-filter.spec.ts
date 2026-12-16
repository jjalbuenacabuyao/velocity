import { freezeClock } from '@testing/time';
import {
  DATE_BUCKETS,
  buildRangeToken,
  dateBucketKey,
  matchesDateValue,
  matchesQuarterValue,
  parseRangeToken,
  quarterKey,
  quarterOptionsWindow,
} from '../issue-date-filter';

// A Wednesday, so "this week" has days on both sides of it.
const NOW = '2026-07-15T12:00:00.000Z';

beforeEach(() => freezeClock(NOW));

describe('dateBucketKey', () => {
  it('buckets a date in the past as overdue', () => {
    expect(dateBucketKey('2026-07-14T00:00:00.000Z')).toBe('date:overdue');
    expect(dateBucketKey('2020-01-01T00:00:00.000Z')).toBe('date:overdue');
  });

  it('buckets today by day, ignoring the time of day', () => {
    expect(dateBucketKey('2026-07-15T00:00:00.000Z')).toBe('date:today');
    expect(dateBucketKey('2026-07-15T23:59:00.000Z')).toBe('date:today');
  });

  it('buckets the rest of the current week separately from later', () => {
    expect(dateBucketKey('2026-07-16T00:00:00.000Z')).toBe('date:week');
    // Luxon weeks end on Sunday; the following Monday is "later".
    expect(dateBucketKey('2026-07-19T00:00:00.000Z')).toBe('date:week');
    expect(dateBucketKey('2026-07-20T00:00:00.000Z')).toBe('date:later');
    expect(dateBucketKey('2027-01-01T00:00:00.000Z')).toBe('date:later');
  });

  it('buckets missing and unparseable dates as none', () => {
    expect(dateBucketKey(null)).toBe('date:none');
    expect(dateBucketKey('')).toBe('date:none');
    expect(dateBucketKey('not-a-date')).toBe('date:none');
  });

  it('only ever returns a key the bucket list declares', () => {
    const ids = DATE_BUCKETS.map((bucket) => bucket.id);

    for (const iso of [
      '2020-01-01',
      '2026-07-15',
      '2026-07-16',
      '2027-01-01',
      null,
    ]) {
      expect(ids).toContain(dateBucketKey(iso));
    }
  });
});

describe('quarterKey', () => {
  it('maps a date to its calendar quarter', () => {
    expect(quarterKey('2026-01-01T00:00:00.000Z')).toBe('2026-Q1');
    expect(quarterKey('2026-03-31T00:00:00.000Z')).toBe('2026-Q1');
    expect(quarterKey('2026-04-01T00:00:00.000Z')).toBe('2026-Q2');
    expect(quarterKey('2026-12-31T00:00:00.000Z')).toBe('2026-Q4');
  });

  it('returns null for missing or invalid dates', () => {
    expect(quarterKey(null)).toBeNull();
    expect(quarterKey('nope')).toBeNull();
  });
});

describe('range tokens', () => {
  it('round-trips through build and parse', () => {
    const token = buildRangeToken('2026-07-01', '2026-07-31');
    expect(token).toBe('range:2026-07-01..2026-07-31');

    const range = parseRangeToken(token);
    expect(range?.from.toISODate()).toBe('2026-07-01');
    expect(range?.to.toISODate()).toBe('2026-07-31');
  });

  it('widens the bounds to whole days', () => {
    const range = parseRangeToken('range:2026-07-01..2026-07-01')!;

    expect(range.from.hour).toBe(0);
    expect(range.to.hour).toBe(23);
  });

  it('rejects tokens that are not ranges or are malformed', () => {
    expect(parseRangeToken('date:today')).toBeNull();
    expect(parseRangeToken('range:')).toBeNull();
    expect(parseRangeToken('range:2026-07-01')).toBeNull();
    expect(parseRangeToken('range:garbage..2026-07-31')).toBeNull();
  });
});

describe('matchesDateValue', () => {
  it('matches bucket tokens through dateBucketKey', () => {
    expect(matchesDateValue('2026-07-15T09:00:00.000Z', 'date:today')).toBe(
      true,
    );
    expect(matchesDateValue('2026-07-15T09:00:00.000Z', 'date:overdue')).toBe(
      false,
    );
    expect(matchesDateValue(null, 'date:none')).toBe(true);
  });

  it('matches range tokens inclusively at both ends', () => {
    const token = buildRangeToken('2026-07-10', '2026-07-20');

    expect(matchesDateValue('2026-07-10T00:00:00.000Z', token)).toBe(true);
    expect(matchesDateValue('2026-07-20T23:00:00.000Z', token)).toBe(true);
    expect(matchesDateValue('2026-07-09T23:59:00.000Z', token)).toBe(false);
    expect(matchesDateValue('2026-07-21T00:00:00.000Z', token)).toBe(false);
  });

  it('never matches a range when the issue has no date', () => {
    expect(
      matchesDateValue(null, buildRangeToken('2026-07-10', '2026-07-20')),
    ).toBe(false);
  });

  it('rejects tokens of an unknown shape', () => {
    expect(
      matchesDateValue('2026-07-15T00:00:00.000Z', 'quarter:2026-Q3'),
    ).toBe(false);
    expect(matchesDateValue('2026-07-15T00:00:00.000Z', 'whatever')).toBe(
      false,
    );
  });
});

describe('matchesQuarterValue', () => {
  it('matches a due date against its quarter token', () => {
    expect(
      matchesQuarterValue('2026-07-15T00:00:00.000Z', 'quarter:2026-Q3'),
    ).toBe(true);
    expect(
      matchesQuarterValue('2026-07-15T00:00:00.000Z', 'quarter:2026-Q2'),
    ).toBe(false);
  });

  it('never matches without a due date or without the prefix', () => {
    expect(matchesQuarterValue(null, 'quarter:2026-Q3')).toBe(false);
    expect(matchesQuarterValue('2026-07-15T00:00:00.000Z', '2026-Q3')).toBe(
      false,
    );
  });
});

describe('quarterOptionsWindow', () => {
  it('spans the previous quarter through four ahead', () => {
    expect(quarterOptionsWindow()).toEqual([
      { id: 'quarter:2026-Q2', label: 'Q2 2026' },
      { id: 'quarter:2026-Q3', label: 'Q3 2026' },
      { id: 'quarter:2026-Q4', label: 'Q4 2026' },
      { id: 'quarter:2027-Q1', label: 'Q1 2027' },
      { id: 'quarter:2027-Q2', label: 'Q2 2027' },
      { id: 'quarter:2027-Q3', label: 'Q3 2027' },
    ]);
  });

  it('rolls the year over correctly from Q4', () => {
    freezeClock('2026-11-15T12:00:00.000Z');

    expect(quarterOptionsWindow().map((option) => option.label)).toEqual([
      'Q3 2026',
      'Q4 2026',
      'Q1 2027',
      'Q2 2027',
      'Q3 2027',
      'Q4 2027',
    ]);
  });
});
