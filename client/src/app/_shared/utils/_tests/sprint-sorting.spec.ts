import { makeSprint } from '@testing/fixtures';
import { sortSprints } from '../sprint-sorting';

const ids = (sprints: { id: string }[]) => sprints.map((sprint) => sprint.id);

describe('sortSprints', () => {
  it('puts sprints in start-date order', () => {
    const second = makeSprint({
      id: 'sp-2',
      startDate: '2026-02-01T00:00:00Z',
    });
    const first = makeSprint({
      id: 'sp-1',
      startDate: '2026-01-01T00:00:00Z',
    });

    expect(ids(sortSprints([second, first]))).toEqual(['sp-1', 'sp-2']);
  });

  it('puts dated sprints ahead of undated ones', () => {
    const undated = makeSprint({ id: 'sp-undated', startDate: null });
    const dated = makeSprint({
      id: 'sp-dated',
      startDate: '2026-01-01T00:00:00Z',
    });

    expect(ids(sortSprints([undated, dated]))).toEqual([
      'sp-dated',
      'sp-undated',
    ]);
  });

  it('falls back to creation time for sprints that tie', () => {
    const later = makeSprint({
      id: 'sp-later',
      startDate: '2026-01-01T00:00:00Z',
      createdAt: '2026-01-05T00:00:00Z',
    });
    const earlier = makeSprint({
      id: 'sp-earlier',
      startDate: '2026-01-01T00:00:00Z',
      createdAt: '2026-01-02T00:00:00Z',
    });

    expect(ids(sortSprints([later, earlier]))).toEqual([
      'sp-earlier',
      'sp-later',
    ]);
  });
});
