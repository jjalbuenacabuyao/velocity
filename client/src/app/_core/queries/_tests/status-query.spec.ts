import { TestBed } from '@angular/core/testing';
import { StatusRepo } from '@core/api/status-repo';
import { StatusQuery } from '@core/queries/status-query';
import { STALE_TIME } from '@core/config';
import { makeStatus } from '@testing/fixtures';
import { callQueryFn } from '@testing/query';

describe('StatusQuery', () => {
  const repo = { getWorkspaceStatuses: vi.fn() };
  let query: StatusQuery;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: StatusRepo, useValue: repo }],
    });
    query = TestBed.inject(StatusQuery);
  });

  describe('keys', () => {
    it('scopes workspace statuses under their workspace', () => {
      expect(query.keys.workspaceStatuses('w1')).toEqual([
        'workspaces',
        'w1',
        'statuses',
      ]);
    });

    it('is stable across calls and distinct per workspace', () => {
      expect(query.keys.workspaceStatuses('w1')).toEqual(
        query.keys.workspaceStatuses('w1'),
      );
      expect(query.keys.workspaceStatuses('w1')).not.toEqual(
        query.keys.workspaceStatuses('w2'),
      );
    });
  });

  describe('getWorkspaceStatuses', () => {
    it('uses the key builder and the shared stale time', () => {
      const options = query.getWorkspaceStatuses('w1');

      expect(options.queryKey).toEqual(query.keys.workspaceStatuses('w1'));
      expect(options.staleTime).toBe(STALE_TIME);
    });

    it('delegates to the repo and returns its result verbatim', async () => {
      const statuses = [makeStatus()];
      repo.getWorkspaceStatuses.mockResolvedValue(statuses);

      await expect(callQueryFn(query.getWorkspaceStatuses('w1'))).resolves.toBe(
        statuses,
      );
      expect(repo.getWorkspaceStatuses).toHaveBeenCalledWith('w1');
    });
  });
});
