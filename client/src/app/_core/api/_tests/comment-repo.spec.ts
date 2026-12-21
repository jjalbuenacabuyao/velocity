import { HttpTestingController } from '@angular/common/http/testing';
import { CommentRepo } from '@core/api/comment-repo';
import { makeComment } from '@testing/fixtures';
import { expectCall, injectRepo } from '@testing/http';

const thread = { type: 'issue', id: 'i1' } as const;

describe('CommentRepo', () => {
  let repo: CommentRepo;
  let http: HttpTestingController;

  beforeEach(() => ({ repo, http } = injectRepo(CommentRepo)));
  afterEach(() => http.verify());

  it('lists the comments of a thread', async () => {
    const comments = [makeComment()];

    await expect(
      expectCall(
        http,
        repo.getComments('w1', thread),
        { method: 'GET', url: '/api/workspaces/w1/issues/i1/comments' },
        comments,
      ),
    ).resolves.toEqual(comments);
  });

  it('creates a top-level comment', async () => {
    const req = { content: 'Looks good' };

    await expectCall(http, repo.createComment('w1', thread, req), {
      method: 'POST',
      url: '/api/workspaces/w1/issues/i1/comments',
      body: req,
    });
  });

  it('creates a reply by carrying the parent id in the body', async () => {
    const req = { content: 'Agreed', parentCommentId: 'c1' };

    await expectCall(http, repo.createComment('w1', thread, req), {
      method: 'POST',
      url: '/api/workspaces/w1/issues/i1/comments',
      body: req,
    });
  });

  it('sends attachments alongside the content', async () => {
    const req = {
      content: 'See the log',
      attachments: [{ id: 'a1' }],
    };

    await expectCall(http, repo.createComment('w1', thread, req), {
      method: 'POST',
      url: '/api/workspaces/w1/issues/i1/comments',
      body: req,
    });
  });

  it('patches a comment by id', async () => {
    await expectCall(
      http,
      repo.updateComment('w1', thread, 'c1', { content: 'Edited' }),
      {
        method: 'PATCH',
        url: '/api/workspaces/w1/issues/i1/comments/c1',
        body: { content: 'Edited' },
      },
    );
  });

  it('omits attachments on update to leave them untouched', async () => {
    const testRequest = (() => {
      void repo.updateComment('w1', thread, 'c1', { content: 'Edited' });
      return http.expectOne('/api/workspaces/w1/issues/i1/comments/c1');
    })();

    expect('attachments' in testRequest.request.body).toBe(false);
    testRequest.flush(makeComment());
  });

  it('deletes a comment by id', async () => {
    await expectCall(http, repo.deleteComment('w1', thread, 'c1'), {
      method: 'DELETE',
      url: '/api/workspaces/w1/issues/i1/comments/c1',
    });
  });
});
