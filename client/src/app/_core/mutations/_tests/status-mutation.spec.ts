import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { StatusRepo } from '@core/api/status-repo';
import { StatusMutation } from '@core/mutations/status-mutation';
import { StatusQuery } from '@core/queries/status-query';
import { Status } from '@_shared/types';
import { makeStatus } from '@testing/fixtures';
import { flushAsync, runMutation } from '@testing/query';

describe('StatusMutation', () => {
  const repo = {
    createStatus: vi.fn(),
    updateStatus: vi.fn(),
    deleteStatus: vi.fn(),
  };

  let mutation: StatusMutation;
  let client: QueryClient;
  let key: readonly unknown[];
  let seeded: Status[];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: StatusRepo, useValue: repo }],
    });
    mutation = TestBed.inject(StatusMutation);
    client = TestBed.inject(QueryClient);
    key = TestBed.inject(StatusQuery).keys.workspaceStatuses('w1');

    seeded = [
      makeStatus({ id: 's1', name: 'Todo', order: 'm' }),
      makeStatus({ id: 's2', name: 'Done', order: 'z' }),
    ];
    client.setQueryData(key, seeded);
  });

  const cached = () => client.getQueryData<Status[]>(key)!;

  describe('keys', () => {
    it('namespaces mutation keys and scopes update/delete by status', () => {
      expect(mutation.keys.create).toEqual(['status', 'create']);
      expect(mutation.keys.update('s1')).toEqual(['status', 'update', 's1']);
      expect(mutation.keys.delete('s1')).toEqual(['status', 'delete', 's1']);
      expect(mutation.keys.update('s1')).not.toEqual(
        mutation.keys.update('s2'),
      );
    });
  });

  describe('create', () => {
    it('calls the repo and invalidates the workspace statuses', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      const created = makeStatus({ id: 's3' });
      repo.createStatus.mockResolvedValue(created);
      const req = { name: 'Doing', order: 'q', statusType: 1, color: 'blue' };

      await runMutation(client, mutation.create('w1'), req as never);

      expect(repo.createStatus).toHaveBeenCalledWith('w1', req);
      expect(invalidate).toHaveBeenCalledWith({ queryKey: key });
    });

    it('does not invalidate when the create fails', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.createStatus.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.create('w1'), { name: 'x' } as never);

      expect(invalidate).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('patches the cached status before the request settles', async () => {
      let resolve!: () => void;
      repo.updateStatus.mockReturnValue(
        new Promise<void>((r) => (resolve = r)),
      );

      const pending = runMutation(client, mutation.update('w1', 's1'), {
        name: 'Renamed',
      });
      await flushAsync();

      expect(cached()[0].name).toBe('Renamed');
      expect(cached()[1].name).toBe('Done');

      resolve();
      await pending;
    });

    it('leaves other fields of the patched status intact', async () => {
      repo.updateStatus.mockResolvedValue(undefined);

      await runMutation(client, mutation.update('w1', 's1'), {
        name: 'Renamed',
      });

      expect(cached()[0]).toMatchObject({
        id: 's1',
        order: 'm',
        name: 'Renamed',
      });
    });

    it('rolls the cache back when the request fails', async () => {
      repo.updateStatus.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.update('w1', 's1'), {
        name: 'Renamed',
      });

      expect(cached()).toEqual(seeded);
    });

    it('invalidates on success and on failure alike', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');

      repo.updateStatus.mockResolvedValue(undefined);
      await runMutation(client, mutation.update('w1', 's1'), { name: 'A' });
      expect(invalidate).toHaveBeenCalledWith({ queryKey: key });

      invalidate.mockClear();
      repo.updateStatus.mockRejectedValue(new Error('boom'));
      await runMutation(client, mutation.update('w1', 's1'), { name: 'B' });
      expect(invalidate).toHaveBeenCalledWith({ queryKey: key });
    });

    it('invalidates the very key the query service builds', async () => {
      // A rename on either side of this pair would silently stop the settings
      // list from refreshing after an edit.
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.updateStatus.mockResolvedValue(undefined);

      await runMutation(client, mutation.update('w1', 's1'), { name: 'A' });

      expect(invalidate).toHaveBeenCalledWith({
        queryKey: TestBed.inject(StatusQuery).keys.workspaceStatuses('w1'),
      });
    });

    it('sends the patch to the repo unchanged', async () => {
      repo.updateStatus.mockResolvedValue(undefined);

      await runMutation(client, mutation.update('w1', 's1'), { color: 'red' });

      expect(repo.updateStatus).toHaveBeenCalledWith('w1', 's1', {
        color: 'red',
      });
    });
  });

  describe('reorder', () => {
    it('moves the status optimistically and sends only the order', async () => {
      repo.updateStatus.mockResolvedValue(undefined);

      await runMutation(client, mutation.reorder('w1'), {
        id: 's1',
        order: 'zz',
      });

      expect(repo.updateStatus).toHaveBeenCalledWith('w1', 's1', {
        order: 'zz',
      });
    });

    it('rolls back a failed reorder', async () => {
      repo.updateStatus.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.reorder('w1'), {
        id: 's1',
        order: 'zz',
      });

      expect(cached()).toEqual(seeded);
    });
  });

  describe('delete', () => {
    it('removes the status from the cache before the request settles', async () => {
      let resolve!: () => void;
      repo.deleteStatus.mockReturnValue(
        new Promise<void>((r) => (resolve = r)),
      );

      const pending = runMutation(
        client,
        mutation.delete('w1', 's1'),
        undefined,
      );
      await flushAsync();

      expect(cached().map((status) => status.id)).toEqual(['s2']);

      resolve();
      await pending;
    });

    it('restores the removed status when the request fails', async () => {
      repo.deleteStatus.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.delete('w1', 's1'), undefined);

      expect(cached()).toEqual(seeded);
    });

    it('calls the repo with the workspace and status', async () => {
      repo.deleteStatus.mockResolvedValue(undefined);

      await runMutation(client, mutation.delete('w1', 's1'), undefined);

      expect(repo.deleteStatus).toHaveBeenCalledWith('w1', 's1');
    });
  });
});
