import { TestBed } from '@angular/core/testing';
import { CommentRepo } from '@core/api/comment-repo';
import { CommentQuery } from '@core/queries/comment-query';
import { STALE_TIME } from '@core/config';
import { makeComment } from '@testing/fixtures';
import { callQueryFn } from '@testing/query';

const thread = { type: 'issue', id: 'i1' } as const;

describe('CommentQuery', () => {
  const repo = { getComments: vi.fn() };
  let query: CommentQuery;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: CommentRepo, useValue: repo }],
    });
    query = TestBed.inject(CommentQuery);
  });

  it('keys comments by thread', () => {
    expect(query.keys.comments(thread)).toEqual(['issue', 'comments', 'i1']);
    expect(query.keys.comments(thread)).not.toEqual(
      query.keys.comments({ type: 'issue', id: 'i2' }),
    );
  });

  it('does not collide with the activity feed of the same thread', () => {
    expect(query.keys.comments(thread)).not.toEqual([
      'issue',
      'activities',
      'i1',
    ]);
  });

  it('wires the options to the key builder and shared stale time', () => {
    const options = query.getComments('w1', thread);

    expect(options.queryKey).toEqual(query.keys.comments(thread));
    expect(options.staleTime).toBe(STALE_TIME);
  });

  it('passes both the workspace and the thread to the repo', async () => {
    const comments = [makeComment()];
    repo.getComments.mockResolvedValue(comments);

    await expect(callQueryFn(query.getComments('w1', thread))).resolves.toBe(
      comments,
    );
    expect(repo.getComments).toHaveBeenCalledWith('w1', thread);
  });
});
