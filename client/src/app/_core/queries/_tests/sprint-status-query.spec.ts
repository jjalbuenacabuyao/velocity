import { TestBed } from '@angular/core/testing';
import { SprintStatusRepo } from '@core/api/sprint-status-repo';
import { SprintStatusQuery } from '@core/queries/sprint-status-query';
import { STALE_TIME } from '@core/config';
import { makeSprintStatus } from '@testing/fixtures';
import { callQueryFn } from '@testing/query';

describe('SprintStatusQuery', () => {
  const repo = { getWorkspaceSprintStatuses: vi.fn() };
  let query: SprintStatusQuery;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: SprintStatusRepo, useValue: repo }],
    });
    query = TestBed.inject(SprintStatusQuery);
  });

  it('scopes sprint statuses under their workspace', () => {
    expect(query.keys.workspaceSprintStatuses('w1')).toEqual([
      'workspaces',
      'w1',
      'sprint-statuses',
    ]);
  });

  it('does not collide with the issue-status key', () => {
    // Both live under the same workspace prefix; only the last segment keeps
    // sprint statuses from clobbering issue statuses in the cache.
    expect(query.keys.workspaceSprintStatuses('w1')).not.toEqual([
      'workspaces',
      'w1',
      'statuses',
    ]);
  });

  it('wires the options to the key builder and shared stale time', () => {
    const options = query.getWorkspaceSprintStatuses('w1');

    expect(options.queryKey).toEqual(query.keys.workspaceSprintStatuses('w1'));
    expect(options.staleTime).toBe(STALE_TIME);
  });

  it('delegates to the repo', async () => {
    const statuses = [makeSprintStatus()];
    repo.getWorkspaceSprintStatuses.mockResolvedValue(statuses);

    await expect(
      callQueryFn(query.getWorkspaceSprintStatuses('w1')),
    ).resolves.toBe(statuses);
    expect(repo.getWorkspaceSprintStatuses).toHaveBeenCalledWith('w1');
  });
});
