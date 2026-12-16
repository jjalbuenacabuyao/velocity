import { TestBed } from '@angular/core/testing';
import { ActivityRepo } from '@core/api/activity-repo';
import { ActivityQuery } from '@core/queries/activity-query';
import { STALE_TIME } from '@core/config';
import { callQueryFn } from '@testing/query';

describe('ActivityQuery', () => {
  const repo = { getIssueActivities: vi.fn() };
  let query: ActivityQuery;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: ActivityRepo, useValue: repo }],
    });
    query = TestBed.inject(ActivityQuery);
  });

  it('keys activities by issue, without the workspace', () => {
    // Issue ids are globally unique, so the workspace is not part of the key —
    // but it still has to reach the repo (see the delegation test below).
    expect(query.keys.issueActivities('i1')).toEqual([
      'issue',
      'activities',
      'i1',
    ]);
    expect(query.keys.issueActivities('i1')).not.toEqual(
      query.keys.issueActivities('i2'),
    );
  });

  it('wires the options to the key builder and shared stale time', () => {
    const options = query.getIssueActivities('w1', 'i1');

    expect(options.queryKey).toEqual(query.keys.issueActivities('i1'));
    expect(options.staleTime).toBe(STALE_TIME);
  });

  it('passes both the workspace and the issue to the repo', async () => {
    const activities = [{ id: 'a1' }];
    repo.getIssueActivities.mockResolvedValue(activities);

    await expect(
      callQueryFn(query.getIssueActivities('w1', 'i1')),
    ).resolves.toBe(activities);
    expect(repo.getIssueActivities).toHaveBeenCalledWith('w1', 'i1');
  });
});
