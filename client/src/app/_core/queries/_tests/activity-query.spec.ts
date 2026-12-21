import { TestBed } from '@angular/core/testing';
import { ActivityRepo } from '@core/api/activity-repo';
import { ActivityQuery } from '@core/queries/activity-query';
import { STALE_TIME } from '@core/config';
import { callQueryFn } from '@testing/query';

const thread = { type: 'issue', id: 'i1' } as const;

describe('ActivityQuery', () => {
  const repo = { getActivities: vi.fn() };
  let query: ActivityQuery;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: ActivityRepo, useValue: repo }],
    });
    query = TestBed.inject(ActivityQuery);
  });

  it('keys activities by thread, without the workspace', () => {
    expect(query.keys.activities(thread)).toEqual([
      'issue',
      'activities',
      'i1',
    ]);
    expect(query.keys.activities(thread)).not.toEqual(
      query.keys.activities({ type: 'issue', id: 'i2' }),
    );
  });

  it('wires the options to the key builder and shared stale time', () => {
    const options = query.getActivities('w1', thread);

    expect(options.queryKey).toEqual(query.keys.activities(thread));
    expect(options.staleTime).toBe(STALE_TIME);
  });

  it('passes both the workspace and the thread to the repo', async () => {
    const activities = [{ id: 'a1' }];
    repo.getActivities.mockResolvedValue(activities);

    await expect(callQueryFn(query.getActivities('w1', thread))).resolves.toBe(
      activities,
    );
    expect(repo.getActivities).toHaveBeenCalledWith('w1', thread);
  });
});
