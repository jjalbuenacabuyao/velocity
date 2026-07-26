import { TestBed } from '@angular/core/testing';
import { TagRepo } from '@core/api/tag-repo';
import { TagQuery } from '@core/queries/tag-query';
import { STALE_TIME } from '@core/config';
import { makeTag } from '@testing/fixtures';
import { callQueryFn } from '@testing/query';

describe('TagQuery', () => {
  const repo = { getWorkspaceTags: vi.fn() };
  let query: TagQuery;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: TagRepo, useValue: repo }],
    });
    query = TestBed.inject(TagQuery);
  });

  it('scopes workspace tags under their workspace', () => {
    expect(query.keys.workspaceTags('w1')).toEqual([
      'workspaces',
      'w1',
      'tags',
    ]);
    expect(query.keys.workspaceTags('w1')).not.toEqual(
      query.keys.workspaceTags('w2'),
    );
  });

  it('wires the options to the key builder and shared stale time', () => {
    const options = query.getWorkspaceTags('w1');

    expect(options.queryKey).toEqual(query.keys.workspaceTags('w1'));
    expect(options.staleTime).toBe(STALE_TIME);
  });

  it('delegates to the repo', async () => {
    const tags = [makeTag()];
    repo.getWorkspaceTags.mockResolvedValue(tags);

    await expect(callQueryFn(query.getWorkspaceTags('w1'))).resolves.toBe(tags);
    expect(repo.getWorkspaceTags).toHaveBeenCalledWith('w1');
  });
});
