import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { CommentRepo } from '@core/api/comment-repo';
import { CommentMutation } from '@core/mutations/comment-mutation';
import { CommentQuery } from '@core/queries/comment-query';
import { Comment } from '@_shared/types';
import { makeComment } from '@testing/fixtures';
import { flushAsync, runMutation } from '@testing/query';

describe('CommentMutation', () => {
  const repo = {
    createComment: vi.fn(),
    updateComment: vi.fn(),
    deleteComment: vi.fn(),
  };

  let mutation: CommentMutation;
  let client: QueryClient;
  let key: readonly unknown[];
  let seeded: Comment[];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: CommentRepo, useValue: repo }],
    });
    mutation = TestBed.inject(CommentMutation);
    client = TestBed.inject(QueryClient);
    key = TestBed.inject(CommentQuery).keys.issueComments('i1');

    seeded = [
      makeComment({
        id: 'c1',
        content: 'First',
        replies: [makeComment({ id: 'r1', content: 'Reply' })],
      }),
      makeComment({ id: 'c2', content: 'Second' }),
    ];
    client.setQueryData(key, seeded);
  });

  const cached = () => client.getQueryData<Comment[]>(key)!;

  it('scopes create by issue and update/delete by comment', () => {
    expect(mutation.keys.create('i1')).toEqual(['comment', 'create', 'i1']);
    expect(mutation.keys.update('c1')).toEqual(['comment', 'update', 'c1']);
    expect(mutation.keys.delete('c1')).not.toEqual(mutation.keys.delete('c2'));
  });

  describe('create', () => {
    it('prepends a top-level comment, newest first', async () => {
      const created = makeComment({ id: 'c3', content: 'Third' });
      repo.createComment.mockResolvedValue(created);

      await runMutation(client, mutation.create('w1', 'i1'), {
        content: 'Third',
      });

      expect(cached().map((comment) => comment.id)).toEqual(['c3', 'c1', 'c2']);
    });

    it('appends a reply under its parent, oldest first', async () => {
      // Replies read top-to-bottom under their parent, the opposite of the
      // top-level ordering.
      const reply = makeComment({ id: 'r2', content: 'Another reply' });
      repo.createComment.mockResolvedValue(reply);

      await runMutation(client, mutation.create('w1', 'i1'), {
        content: 'Another reply',
        parentCommentId: 'c1',
      });

      expect(cached()[0].replies.map((r) => r.id)).toEqual(['r1', 'r2']);
      expect(cached().map((comment) => comment.id)).toEqual(['c1', 'c2']);
    });

    it('is idempotent when the realtime echo already inserted the comment', async () => {
      repo.createComment.mockResolvedValue(seeded[0]);

      await runMutation(client, mutation.create('w1', 'i1'), {
        content: 'First',
      });

      expect(cached().map((comment) => comment.id)).toEqual(['c1', 'c2']);
    });

    it('does not detect duplicates only at the top level', async () => {
      repo.createComment.mockResolvedValue(seeded[0].replies[0]);

      await runMutation(client, mutation.create('w1', 'i1'), {
        content: 'Reply',
      });

      expect(cached().map((comment) => comment.id)).toEqual(['c1', 'c2']);
    });

    it('seeds an empty cache with a top-level comment', async () => {
      client.removeQueries({ queryKey: key });
      const created = makeComment({ id: 'c3' });
      repo.createComment.mockResolvedValue(created);

      await runMutation(client, mutation.create('w1', 'i1'), {
        content: 'Third',
      });

      expect(cached()).toEqual([created]);
    });

    it('leaves an empty cache alone for a reply', async () => {
      // With no parent in cache there is nothing to attach to; the invalidation
      // on settle refetches the thread instead.
      client.removeQueries({ queryKey: key });
      repo.createComment.mockResolvedValue(makeComment({ id: 'r9' }));

      await runMutation(client, mutation.create('w1', 'i1'), {
        content: 'Reply',
        parentCommentId: 'c1',
      });

      expect(client.getQueryData(key)).toBeUndefined();
    });

    it('invalidates the thread on settle', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.createComment.mockResolvedValue(makeComment());

      await runMutation(client, mutation.create('w1', 'i1'), {
        content: 'Third',
      });

      expect(invalidate).toHaveBeenCalledWith({ queryKey: key });
    });
  });

  describe('update', () => {
    it('patches a top-level comment optimistically', async () => {
      let resolve!: (value: Comment) => void;
      repo.updateComment.mockReturnValue(
        new Promise<Comment>((r) => (resolve = r)),
      );

      const pending = runMutation(client, mutation.update('w1', 'i1', 'c1'), {
        content: 'Edited',
      });
      await flushAsync();

      expect(cached()[0].content).toBe('Edited');

      resolve(makeComment());
      await pending;
    });

    it('patches a nested reply too', async () => {
      repo.updateComment.mockResolvedValue(makeComment());

      await runMutation(client, mutation.update('w1', 'i1', 'r1'), {
        content: 'Edited reply',
      });

      expect(cached()[0].replies[0].content).toBe('Edited reply');
    });

    it('rolls back a failed update', async () => {
      repo.updateComment.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.update('w1', 'i1', 'c1'), {
        content: 'Edited',
      });

      expect(cached()).toEqual(seeded);
    });
  });

  describe('delete', () => {
    it('removes a top-level comment', async () => {
      repo.deleteComment.mockResolvedValue(undefined);

      await runMutation(client, mutation.delete('w1', 'i1', 'c1'), undefined);

      expect(cached().map((comment) => comment.id)).toEqual(['c2']);
    });

    it('removes a reply from its parent', async () => {
      repo.deleteComment.mockResolvedValue(undefined);

      await runMutation(client, mutation.delete('w1', 'i1', 'r1'), undefined);

      expect(cached()[0].replies).toEqual([]);
      expect(cached().map((comment) => comment.id)).toEqual(['c1', 'c2']);
    });

    it('rolls back a failed delete', async () => {
      repo.deleteComment.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.delete('w1', 'i1', 'c1'), undefined);

      expect(cached()).toEqual(seeded);
      expect(repo.deleteComment).toHaveBeenCalledWith('w1', 'i1', 'c1');
    });
  });
});
