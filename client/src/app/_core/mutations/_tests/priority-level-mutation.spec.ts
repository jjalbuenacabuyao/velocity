import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { PriorityLevelRepo } from '@core/api/priority-level-repo';
import { PriorityLevelMutation } from '@core/mutations/priority-level-mutation';
import { PriorityLevelQuery } from '@core/queries/priority-level-query';
import { PriorityLevel } from '@_shared/types';
import { makePriorityLevel } from '@testing/fixtures';
import { flushAsync, runMutation } from '@testing/query';

describe('PriorityLevelMutation', () => {
  const repo = {
    createPriorityLevel: vi.fn(),
    updatePriorityLevel: vi.fn(),
    deletePriorityLevel: vi.fn(),
  };

  let mutation: PriorityLevelMutation;
  let client: QueryClient;
  let key: readonly unknown[];
  let seeded: PriorityLevel[];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: PriorityLevelRepo, useValue: repo }],
    });
    mutation = TestBed.inject(PriorityLevelMutation);
    client = TestBed.inject(QueryClient);
    key = TestBed.inject(PriorityLevelQuery).keys.workspacePriorityLevels('w1');

    seeded = [
      makePriorityLevel({ id: 'p1', name: 'High', order: 'a' }),
      makePriorityLevel({ id: 'p2', name: 'Low', order: 'z' }),
    ];
    client.setQueryData(key, seeded);
  });

  const cached = () => client.getQueryData<PriorityLevel[]>(key)!;

  it('scopes update and delete keys by priority level', () => {
    expect(mutation.keys.create).toEqual(['priority-level', 'create']);
    expect(mutation.keys.update('p1')).toEqual([
      'priority-level',
      'update',
      'p1',
    ]);
    expect(mutation.keys.delete('p1')).not.toEqual(mutation.keys.delete('p2'));
  });

  describe('create', () => {
    it('appends the created level and invalidates', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.createPriorityLevel.mockResolvedValue(
        makePriorityLevel({ id: 'p3' }),
      );

      await runMutation(client, mutation.create('w1'), {
        name: 'Urgent',
        icon: 'zap',
        order: 'm',
        color: 'red',
      });

      expect(cached().map((level) => level.id)).toEqual(['p1', 'p2', 'p3']);
      expect(invalidate).toHaveBeenCalledWith({ queryKey: key });
    });

    it('restores the snapshot when the create fails', async () => {
      repo.createPriorityLevel.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.create('w1'), {
        name: 'Urgent',
        icon: 'zap',
        order: 'm',
        color: 'red',
      });

      expect(cached()).toEqual(seeded);
    });
  });

  describe('update', () => {
    it('patches the cached level before the request settles', async () => {
      let resolve!: () => void;
      repo.updatePriorityLevel.mockReturnValue(
        new Promise<void>((r) => (resolve = r)),
      );

      const pending = runMutation(client, mutation.update('w1', 'p1'), {
        name: 'Critical',
      });
      await flushAsync();

      expect(cached()[0]).toMatchObject({
        id: 'p1',
        order: 'a',
        name: 'Critical',
      });

      resolve();
      await pending;
    });

    it('rolls back a failed update', async () => {
      repo.updatePriorityLevel.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.update('w1', 'p1'), {
        name: 'Critical',
      });

      expect(cached()).toEqual(seeded);
    });
  });

  describe('reorder', () => {
    it('sends only the order and patches the cache', async () => {
      repo.updatePriorityLevel.mockResolvedValue(makePriorityLevel());

      await runMutation(client, mutation.reorder('w1'), {
        id: 'p1',
        order: 'zz',
      });

      expect(repo.updatePriorityLevel).toHaveBeenCalledWith('w1', 'p1', {
        order: 'zz',
      });
    });

    it('rolls back a failed reorder', async () => {
      repo.updatePriorityLevel.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.reorder('w1'), {
        id: 'p1',
        order: 'zz',
      });

      expect(cached()).toEqual(seeded);
    });
  });

  describe('delete', () => {
    it('removes the level optimistically', async () => {
      let resolve!: () => void;
      repo.deletePriorityLevel.mockReturnValue(
        new Promise<void>((r) => (resolve = r)),
      );

      const pending = runMutation(
        client,
        mutation.delete('w1', 'p1'),
        undefined,
      );
      await flushAsync();

      expect(cached().map((level) => level.id)).toEqual(['p2']);

      resolve();
      await pending;
    });

    it('restores the level when the delete fails', async () => {
      repo.deletePriorityLevel.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.delete('w1', 'p1'), undefined);

      expect(cached()).toEqual(seeded);
      expect(repo.deletePriorityLevel).toHaveBeenCalledWith('w1', 'p1');
    });
  });
});
