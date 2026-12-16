import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { WorkspaceRepo } from '@core/api/workspace-repo';
import { WorkspaceQuery } from '@core/queries/workspace-query';
import { STALE_TIME } from '@core/config';
import { makeWorkspace } from '@testing/fixtures';
import { callQueryFn } from '@testing/query';

describe('WorkspaceQuery', () => {
  const repo = { getWorkspaceById: vi.fn() };
  let query: WorkspaceQuery;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: WorkspaceRepo, useValue: repo }],
    });
    query = TestBed.inject(WorkspaceQuery);
  });

  it('keys a workspace by its id', () => {
    expect(query.keys.workspace('w1')).toEqual(['workspaces', 'w1']);
    expect(query.keys.workspace('w1')).not.toEqual(query.keys.workspace('w2'));
  });

  it('wires the options to the key builder and shared stale time', () => {
    const options = query.getById('w1');

    expect(options.queryKey).toEqual(query.keys.workspace('w1'));
    expect(options.staleTime).toBe(STALE_TIME);
  });

  it('does not retry a 404, so a bad workspace id fails fast', () => {
    // A nonexistent workspace must surface immediately for the redirect guard,
    // not after three backed-off retries.
    const retry = query.getById('w1').retry as (
      failureCount: number,
      error: Error,
    ) => boolean;

    expect(retry(0, new HttpErrorResponse({ status: 404 }))).toBe(false);
    expect(retry(0, new HttpErrorResponse({ status: 500 }))).toBe(true);
  });

  it('delegates to the repo', async () => {
    const workspace = makeWorkspace();
    repo.getWorkspaceById.mockResolvedValue(workspace);

    await expect(callQueryFn(query.getById('w1'))).resolves.toBe(workspace);
    expect(repo.getWorkspaceById).toHaveBeenCalledWith('w1');
  });
});
