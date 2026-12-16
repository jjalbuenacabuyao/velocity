import { TestBed } from '@angular/core/testing';
import { SprintRepo } from '@core/api/sprint-repo';
import { SprintQuery } from '@core/queries/sprint-query';
import { STALE_TIME } from '@core/config';
import { makeSprint } from '@testing/fixtures';
import { callQueryFn } from '@testing/query';

describe('SprintQuery', () => {
  const repo = {
    getTeamSprints: vi.fn(),
    getTeamSprintsWithProgress: vi.fn(),
  };
  let query: SprintQuery;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: SprintRepo, useValue: repo }],
    });
    query = TestBed.inject(SprintQuery);
  });

  describe('keys', () => {
    it('scopes sprints under their workspace and team', () => {
      expect(query.keys.teamSprints('w1', 't1')).toEqual([
        'workspaces',
        'w1',
        'teams',
        't1',
        'sprints',
      ]);
    });

    it('nests the progress key under the plain sprints key', () => {
      // The prefix relationship is what lets a single invalidation of
      // `teamSprints` also drop the progress variant.
      expect(query.keys.teamSprintsWithProgress('w1', 't1')).toEqual([
        ...query.keys.teamSprints('w1', 't1'),
        'progress',
      ]);
    });

    it('distinguishes teams and workspaces', () => {
      expect(query.keys.teamSprints('w1', 't1')).not.toEqual(
        query.keys.teamSprints('w1', 't2'),
      );
      expect(query.keys.teamSprints('w1', 't1')).not.toEqual(
        query.keys.teamSprints('w2', 't1'),
      );
    });
  });

  it('wires both operations to their key builders and stale time', () => {
    expect(query.getTeamSprints('w1', 't1').queryKey).toEqual(
      query.keys.teamSprints('w1', 't1'),
    );
    expect(query.getTeamSprints('w1', 't1').staleTime).toBe(STALE_TIME);
    expect(query.getTeamSprintsWithProgress('w1', 't1').queryKey).toEqual(
      query.keys.teamSprintsWithProgress('w1', 't1'),
    );
  });

  it('delegates each operation to its own repo method', async () => {
    const sprints = [makeSprint()];
    repo.getTeamSprints.mockResolvedValue(sprints);
    repo.getTeamSprintsWithProgress.mockResolvedValue([]);

    await expect(callQueryFn(query.getTeamSprints('w1', 't1'))).resolves.toBe(
      sprints,
    );
    expect(repo.getTeamSprints).toHaveBeenCalledWith('w1', 't1');

    await callQueryFn(query.getTeamSprintsWithProgress('w1', 't1'));
    expect(repo.getTeamSprintsWithProgress).toHaveBeenCalledWith('w1', 't1');
  });
});
