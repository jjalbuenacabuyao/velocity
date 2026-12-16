import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { SprintStatusRepo } from '@core/api/sprint-status-repo';
import { SprintStatusMutation } from '@core/mutations/sprint-status-mutation';
import { SprintStatusQuery } from '@core/queries/sprint-status-query';
import { SprintStatus } from '@_shared/types';
import { makeSprintStatus } from '@testing/fixtures';
import { flushAsync, runMutation } from '@testing/query';

describe('SprintStatusMutation', () => {
  const repo = {
    createSprintStatus: vi.fn(),
    updateSprintStatus: vi.fn(),
    deleteSprintStatus: vi.fn(),
  };

  let mutation: SprintStatusMutation;
  let client: QueryClient;
  let key: readonly unknown[];
  let seeded: SprintStatus[];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: SprintStatusRepo, useValue: repo }],
    });
    mutation = TestBed.inject(SprintStatusMutation);
    client = TestBed.inject(QueryClient);
    key = TestBed.inject(SprintStatusQuery).keys.workspaceSprintStatuses('w1');

    seeded = [
      makeSprintStatus({ id: 'ss1', name: 'Draft', order: 'a' }),
      makeSprintStatus({ id: 'ss2', name: 'Active', order: 'm' }),
    ];
    client.setQueryData(key, seeded);
  });

  const cached = () => client.getQueryData<SprintStatus[]>(key)!;

  it('scopes update and delete keys by sprint status', () => {
    expect(mutation.keys.create).toEqual(['sprint-status', 'create']);
    expect(mutation.keys.update('ss1')).toEqual([
      'sprint-status',
      'update',
      'ss1',
    ]);
    expect(mutation.keys.delete('ss1')).not.toEqual(
      mutation.keys.delete('ss2'),
    );
  });

  describe('create', () => {
    it('invalidates on success rather than patching the cache', async () => {
      // Unlike tags, sprint statuses re-fetch after a create — order is
      // assigned server-side, so a local append could land in the wrong place.
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.createSprintStatus.mockResolvedValue(
        makeSprintStatus({ id: 'ss3' }),
      );

      await runMutation(client, mutation.create('w1'), {
        name: 'Closed',
      } as never);

      expect(cached().map((status) => status.id)).toEqual(['ss1', 'ss2']);
      expect(invalidate).toHaveBeenCalledWith({ queryKey: key });
    });

    it('does not invalidate when the create fails', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.createSprintStatus.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.create('w1'), { name: 'x' } as never);

      expect(invalidate).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('patches the cached status before the request settles', async () => {
      let resolve!: () => void;
      repo.updateSprintStatus.mockReturnValue(
        new Promise<void>((r) => (resolve = r)),
      );

      const pending = runMutation(client, mutation.update('w1', 'ss1'), {
        name: 'Planning',
      });
      await flushAsync();

      expect(cached()[0]).toMatchObject({ id: 'ss1', name: 'Planning' });

      resolve();
      await pending;
    });

    it('rolls back a failed update but still invalidates', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.updateSprintStatus.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.update('w1', 'ss1'), {
        name: 'Planning',
      });

      expect(cached()).toEqual(seeded);
      expect(invalidate).toHaveBeenCalledWith({ queryKey: key });
    });
  });

  describe('reorder', () => {
    it('sends only the order', async () => {
      repo.updateSprintStatus.mockResolvedValue(makeSprintStatus());

      await runMutation(client, mutation.reorder('w1'), {
        id: 'ss1',
        order: 'zz',
      });

      expect(repo.updateSprintStatus).toHaveBeenCalledWith('w1', 'ss1', {
        order: 'zz',
      });
      expect(cached()[0].order).toBe('zz');
    });

    it('rolls back a failed reorder', async () => {
      repo.updateSprintStatus.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.reorder('w1'), {
        id: 'ss1',
        order: 'zz',
      });

      expect(cached()).toEqual(seeded);
    });
  });

  describe('delete', () => {
    it('removes the status optimistically', async () => {
      let resolve!: () => void;
      repo.deleteSprintStatus.mockReturnValue(
        new Promise<void>((r) => (resolve = r)),
      );

      const pending = runMutation(
        client,
        mutation.delete('w1', 'ss1'),
        undefined,
      );
      await flushAsync();

      expect(cached().map((status) => status.id)).toEqual(['ss2']);

      resolve();
      await pending;
    });

    it('restores the status when the delete fails', async () => {
      repo.deleteSprintStatus.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.delete('w1', 'ss1'), undefined);

      expect(cached()).toEqual(seeded);
      expect(repo.deleteSprintStatus).toHaveBeenCalledWith('w1', 'ss1');
    });
  });
});
