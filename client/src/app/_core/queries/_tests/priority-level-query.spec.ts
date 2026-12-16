import { TestBed } from '@angular/core/testing';
import { PriorityLevelRepo } from '@core/api/priority-level-repo';
import { PriorityLevelQuery } from '@core/queries/priority-level-query';
import { STALE_TIME } from '@core/config';
import { makePriorityLevel } from '@testing/fixtures';
import { callQueryFn } from '@testing/query';

describe('PriorityLevelQuery', () => {
  const repo = { getWorkspacePriotityLevels: vi.fn() };
  let query: PriorityLevelQuery;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: PriorityLevelRepo, useValue: repo }],
    });
    query = TestBed.inject(PriorityLevelQuery);
  });

  it('scopes priority levels under their workspace', () => {
    expect(query.keys.workspacePriorityLevels('w1')).toEqual([
      'workspaces',
      'w1',
      'priority-levels',
    ]);
    expect(query.keys.workspacePriorityLevels('w1')).not.toEqual(
      query.keys.workspacePriorityLevels('w2'),
    );
  });

  it('wires the options to the key builder and shared stale time', () => {
    const options = query.getWorkspacePriorityLevels('w1');

    expect(options.queryKey).toEqual(query.keys.workspacePriorityLevels('w1'));
    expect(options.staleTime).toBe(STALE_TIME);
  });

  it('delegates to the repo', async () => {
    const levels = [makePriorityLevel()];
    repo.getWorkspacePriotityLevels.mockResolvedValue(levels);

    await expect(
      callQueryFn(query.getWorkspacePriorityLevels('w1')),
    ).resolves.toBe(levels);
    expect(repo.getWorkspacePriotityLevels).toHaveBeenCalledWith('w1');
  });
});
