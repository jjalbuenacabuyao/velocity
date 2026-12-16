import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { TagRepo } from '@core/api/tag-repo';
import { TagMutation } from '@core/mutations/tag-mutation';
import { TagQuery } from '@core/queries/tag-query';
import { Tag } from '@_shared/types';
import { makeTag } from '@testing/fixtures';
import { flushAsync, runMutation } from '@testing/query';

describe('TagMutation', () => {
  const repo = { createTag: vi.fn(), updateTag: vi.fn(), deleteTag: vi.fn() };

  let mutation: TagMutation;
  let client: QueryClient;
  let key: readonly unknown[];
  let seeded: Tag[];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: TagRepo, useValue: repo }],
    });
    mutation = TestBed.inject(TagMutation);
    client = TestBed.inject(QueryClient);
    key = TestBed.inject(TagQuery).keys.workspaceTags('w1');

    seeded = [
      makeTag({ id: 't1', name: 'bug' }),
      makeTag({ id: 't2', name: 'ux' }),
    ];
    client.setQueryData(key, seeded);
  });

  const cached = () => client.getQueryData<Tag[]>(key)!;

  it('scopes update and delete keys by tag', () => {
    expect(mutation.keys.create).toEqual(['tag', 'create']);
    expect(mutation.keys.update('t1')).toEqual(['tag', 'update', 't1']);
    expect(mutation.keys.delete('t1')).not.toEqual(mutation.keys.delete('t2'));
  });

  describe('create', () => {
    it('appends the created tag to the cached list', async () => {
      const created = makeTag({ id: 't3', name: 'infra' });
      repo.createTag.mockResolvedValue(created);

      await runMutation(client, mutation.create('w1'), {
        name: 'infra',
        color: 'blue',
      });

      expect(cached().map((tag) => tag.id)).toEqual(['t1', 't2', 't3']);
      expect(repo.createTag).toHaveBeenCalledWith('w1', {
        name: 'infra',
        color: 'blue',
      });
    });

    it('restores the snapshot when the create fails', async () => {
      repo.createTag.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.create('w1'), {
        name: 'infra',
        color: 'blue',
      });

      expect(cached()).toEqual(seeded);
    });

    it('invalidates on settle either way', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.createTag.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.create('w1'), {
        name: 'infra',
        color: 'blue',
      });

      expect(invalidate).toHaveBeenCalledWith({ queryKey: key });
    });
  });

  describe('update', () => {
    it('patches the cached tag before the request settles', async () => {
      let resolve!: () => void;
      repo.updateTag.mockReturnValue(new Promise<void>((r) => (resolve = r)));

      const pending = runMutation(client, mutation.update('w1', 't1'), {
        color: 'green',
      });
      await flushAsync();

      expect(cached()[0]).toMatchObject({
        id: 't1',
        name: 'bug',
        color: 'green',
      });

      resolve();
      await pending;
    });

    it('rolls back a failed update', async () => {
      repo.updateTag.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.update('w1', 't1'), {
        color: 'green',
      });

      expect(cached()).toEqual(seeded);
    });

    it('invalidates the key the query service builds', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.updateTag.mockResolvedValue(makeTag());

      await runMutation(client, mutation.update('w1', 't1'), {
        color: 'green',
      });

      expect(invalidate).toHaveBeenCalledWith({
        queryKey: TestBed.inject(TagQuery).keys.workspaceTags('w1'),
      });
    });
  });

  describe('delete', () => {
    it('removes the tag optimistically', async () => {
      let resolve!: () => void;
      repo.deleteTag.mockReturnValue(new Promise<void>((r) => (resolve = r)));

      const pending = runMutation(
        client,
        mutation.delete('w1', 't1'),
        undefined,
      );
      await flushAsync();

      expect(cached().map((tag) => tag.id)).toEqual(['t2']);

      resolve();
      await pending;
    });

    it('restores the tag when the delete fails', async () => {
      repo.deleteTag.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.delete('w1', 't1'), undefined);

      expect(cached()).toEqual(seeded);
      expect(repo.deleteTag).toHaveBeenCalledWith('w1', 't1');
    });
  });
});
