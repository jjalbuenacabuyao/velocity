import { TestBed } from '@angular/core/testing';
import { ViewRepo } from '@core/api/view-repo';
import { ViewQuery } from '@core/queries/view-query';
import { STALE_TIME } from '@core/config';
import { makeView } from '@testing/fixtures';
import { callQueryFn } from '@testing/query';

describe('ViewQuery', () => {
  const repo = { getTeamViews: vi.fn(), getMyViews: vi.fn() };
  let query: ViewQuery;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: ViewRepo, useValue: repo }],
    });
    query = TestBed.inject(ViewQuery);
  });

  describe('keys', () => {
    it('includes the view type, so issue and sprint views cache apart', () => {
      expect(query.keys.teamViews('w1', 't1', 'issues')).toEqual([
        'workspaces',
        'w1',
        'teams',
        't1',
        'views',
        'issues',
      ]);
      expect(query.keys.teamViews('w1', 't1', 'issues')).not.toEqual(
        query.keys.teamViews('w1', 't1', 'sprints'),
      );
    });

    it('keeps personal views in a separate namespace from team views', () => {
      expect(query.keys.myViews('w1', 'issues')).toEqual([
        'workspaces',
        'w1',
        'my-views',
        'issues',
      ]);
      expect(query.keys.myViews('w1', 'issues')).not.toEqual(
        query.keys.teamViews('w1', 't1', 'issues'),
      );
    });
  });

  it('wires both operations to their key builders and stale time', () => {
    expect(query.getTeamViews('w1', 't1', 'issues').queryKey).toEqual(
      query.keys.teamViews('w1', 't1', 'issues'),
    );
    expect(query.getTeamViews('w1', 't1', 'issues').staleTime).toBe(STALE_TIME);
    expect(query.getMyViews('w1', 'sprints').queryKey).toEqual(
      query.keys.myViews('w1', 'sprints'),
    );
  });

  it('passes the type through to the repo', async () => {
    const views = [makeView()];
    repo.getTeamViews.mockResolvedValue(views);
    repo.getMyViews.mockResolvedValue([]);

    await expect(
      callQueryFn(query.getTeamViews('w1', 't1', 'sprints')),
    ).resolves.toBe(views);
    expect(repo.getTeamViews).toHaveBeenCalledWith('w1', 't1', 'sprints');

    await callQueryFn(query.getMyViews('w1', 'issues'));
    expect(repo.getMyViews).toHaveBeenCalledWith('w1', 'issues');
  });
});
