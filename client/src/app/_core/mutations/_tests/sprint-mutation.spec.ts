import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { SprintRepo } from '@core/api/sprint-repo';
import { SprintMutation } from '@core/mutations/sprint-mutation';
import { SprintQuery } from '@core/queries/sprint-query';
import { Sprint } from '@_shared/types';
import { makeSprint } from '@testing/fixtures';
import { flushAsync, runMutation } from '@testing/query';

describe('SprintMutation', () => {
  const repo = {
    createSprint: vi.fn(),
    updateSprint: vi.fn(),
    deleteSprint: vi.fn(),
  };

  let mutation: SprintMutation;
  let client: QueryClient;
  let key: readonly unknown[];
  let seeded: Sprint[];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: SprintRepo, useValue: repo }],
    });
    mutation = TestBed.inject(SprintMutation);
    client = TestBed.inject(QueryClient);
    key = TestBed.inject(SprintQuery).keys.teamSprints('w1', 't1');

    seeded = [
      makeSprint({ id: 'sp1', title: 'Sprint 1' }),
      makeSprint({ id: 'sp2', title: 'Sprint 2' }),
    ];
    client.setQueryData(key, seeded);
  });

  const cached = () => client.getQueryData<Sprint[]>(key)!;

  it('scopes update and delete keys by sprint', () => {
    expect(mutation.keys.create).toEqual(['sprint', 'create']);
    expect(mutation.keys.update('sp1')).toEqual(['sprint', 'update', 'sp1']);
    expect(mutation.keys.delete('sp1')).not.toEqual(
      mutation.keys.delete('sp2'),
    );
  });

  describe('create', () => {
    it('appends the created sprint to the team list', async () => {
      repo.createSprint.mockResolvedValue(makeSprint({ id: 'sp3' }));

      await runMutation(client, mutation.create('w1', 't1'), {
        title: 'Sprint 3',
      });

      expect(cached().map((sprint) => sprint.id)).toEqual([
        'sp1',
        'sp2',
        'sp3',
      ]);
      expect(repo.createSprint).toHaveBeenCalledWith('w1', 't1', {
        title: 'Sprint 3',
      });
    });

    it('restores the snapshot when the create fails', async () => {
      repo.createSprint.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.create('w1', 't1'), {
        title: 'Sprint 3',
      });

      expect(cached()).toEqual(seeded);
    });
  });

  describe('update', () => {
    it('patches the cached sprint before the request settles', async () => {
      let resolve!: () => void;
      repo.updateSprint.mockReturnValue(
        new Promise<void>((r) => (resolve = r)),
      );

      const pending = runMutation(client, mutation.update('w1', 't1', 'sp1'), {
        title: 'Renamed',
      });
      await flushAsync();

      expect(cached()[0].title).toBe('Renamed');

      resolve();
      await pending;
    });

    it('rolls back a failed update', async () => {
      repo.updateSprint.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.update('w1', 't1', 'sp1'), {
        title: 'Renamed',
      });

      expect(cached()).toEqual(seeded);
    });

    it('invalidates the key the query service builds', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.updateSprint.mockResolvedValue(makeSprint());

      await runMutation(client, mutation.update('w1', 't1', 'sp1'), {
        title: 'Renamed',
      });

      expect(invalidate).toHaveBeenCalledWith({
        queryKey: TestBed.inject(SprintQuery).keys.teamSprints('w1', 't1'),
      });
    });
  });

  describe('delete', () => {
    it('removes the sprint optimistically', async () => {
      let resolve!: () => void;
      repo.deleteSprint.mockReturnValue(
        new Promise<void>((r) => (resolve = r)),
      );

      const pending = runMutation(
        client,
        mutation.delete('w1', 't1', 'sp1'),
        undefined,
      );
      await flushAsync();

      expect(cached().map((sprint) => sprint.id)).toEqual(['sp2']);

      resolve();
      await pending;
    });

    it('also invalidates issues, whose sprint assignment just changed', async () => {
      // Deleting a sprint orphans its issues server-side, so every issue cache
      // has to be refetched — not just the sprint list.
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.deleteSprint.mockResolvedValue(undefined);

      await runMutation(client, mutation.delete('w1', 't1', 'sp1'), undefined);

      expect(invalidate).toHaveBeenCalledWith({ queryKey: key });
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ['issue'] });
    });

    it('restores the sprint when the delete fails', async () => {
      repo.deleteSprint.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.delete('w1', 't1', 'sp1'), undefined);

      expect(cached()).toEqual(seeded);
      expect(repo.deleteSprint).toHaveBeenCalledWith('w1', 't1', 'sp1');
    });
  });
});
