import { TestBed } from '@angular/core/testing';
import { CommentRepo } from '@core/api/comment-repo';
import { CommentQuery } from '@core/queries/comment-query';
import { STALE_TIME } from '@core/config';
import { makeComment } from '@testing/fixtures';
import { callQueryFn } from '@testing/query';

describe('CommentQuery', () => {
  const repo = { getIssueComments: vi.fn() };
  let query: CommentQuery;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: CommentRepo, useValue: repo }],
    });
    query = TestBed.inject(CommentQuery);
  });

  it('keys comments by issue', () => {
    expect(query.keys.issueComments('i1')).toEqual(['issue', 'comments', 'i1']);
    expect(query.keys.issueComments('i1')).not.toEqual(
      query.keys.issueComments('i2'),
    );
  });

  it('does not collide with the activity feed of the same issue', () => {
    expect(query.keys.issueComments('i1')).not.toEqual([
      'issue',
      'activities',
      'i1',
    ]);
  });

  it('wires the options to the key builder and shared stale time', () => {
    const options = query.getIssueComments('w1', 'i1');

    expect(options.queryKey).toEqual(query.keys.issueComments('i1'));
    expect(options.staleTime).toBe(STALE_TIME);
  });

  it('passes both the workspace and the issue to the repo', async () => {
    const comments = [makeComment()];
    repo.getIssueComments.mockResolvedValue(comments);

    await expect(callQueryFn(query.getIssueComments('w1', 'i1'))).resolves.toBe(
      comments,
    );
    expect(repo.getIssueComments).toHaveBeenCalledWith('w1', 'i1');
  });
});
