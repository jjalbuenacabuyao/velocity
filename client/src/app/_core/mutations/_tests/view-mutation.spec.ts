import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { ViewRepo } from '@core/api/view-repo';
import { ViewMutation } from '@core/mutations/view-mutation';
import { ViewQuery } from '@core/queries/view-query';
import { View } from '@_shared/types';
import { makeView } from '@testing/fixtures';
import { flushAsync, runMutation } from '@testing/query';

describe('ViewMutation', () => {
  const repo = {
    createView: vi.fn(),
    updateView: vi.fn(),
    deleteView: vi.fn(),
    createMyView: vi.fn(),
    updateMyView: vi.fn(),
    deleteMyView: vi.fn(),
  };

  let mutation: ViewMutation;
  let client: QueryClient;
  let query: ViewQuery;
  let teamKey: readonly unknown[];
  let myKey: readonly unknown[];
  let seeded: View[];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: ViewRepo, useValue: repo }],
    });
    mutation = TestBed.inject(ViewMutation);
    client = TestBed.inject(QueryClient);
    query = TestBed.inject(ViewQuery);
    teamKey = query.keys.teamViews('w1', 't1', 'issues');
    myKey = query.keys.myViews('w1', 'issues');

    seeded = [makeView({ id: 'v1' }), makeView({ id: 'v2' })];
    client.setQueryData(teamKey, seeded);
    client.setQueryData(myKey, seeded);
  });

  const teamViews = () => client.getQueryData<View[]>(teamKey)!;
  const myViews = () => client.getQueryData<View[]>(myKey)!;

  it('scopes update and delete keys by view', () => {
    expect(mutation.keys.create).toEqual(['view', 'create']);
    expect(mutation.keys.update('v1')).toEqual(['view', 'update', 'v1']);
    expect(mutation.keys.delete('v1')).not.toEqual(mutation.keys.delete('v2'));
  });

  describe('routing between team and personal views', () => {
    // A null teamId means "personal view", which is a different endpoint AND a
    // different cache key — getting this wrong writes into the wrong list.
    it('creates a team view through the team endpoint', async () => {
      repo.createView.mockResolvedValue(makeView({ id: 'v3' }));

      await runMutation(client, mutation.create('w1', 't1', 'issues'), {
        name: 'New',
        type: 'issues',
        payload: '{}',
      });

      expect(repo.createView).toHaveBeenCalledWith('w1', 't1', {
        name: 'New',
        type: 'issues',
        payload: '{}',
      });
      expect(repo.createMyView).not.toHaveBeenCalled();
      expect(teamViews().map((view) => view.id)).toEqual(['v1', 'v2', 'v3']);
    });

    it('creates a personal view through the me endpoint', async () => {
      repo.createMyView.mockResolvedValue(makeView({ id: 'v3' }));

      await runMutation(client, mutation.create('w1', null, 'issues'), {
        name: 'Mine',
        type: 'issues',
        payload: '{}',
      });

      expect(repo.createMyView).toHaveBeenCalledWith('w1', {
        name: 'Mine',
        type: 'issues',
        payload: '{}',
      });
      expect(repo.createView).not.toHaveBeenCalled();
      expect(myViews().map((view) => view.id)).toEqual(['v1', 'v2', 'v3']);
    });

    it('routes update and delete the same way', async () => {
      repo.updateMyView.mockResolvedValue(makeView());
      repo.deleteMyView.mockResolvedValue(undefined);

      await runMutation(client, mutation.update('w1', null, 'issues', 'v1'), {
        name: 'Renamed',
      });
      expect(repo.updateMyView).toHaveBeenCalledWith('w1', 'v1', {
        name: 'Renamed',
      });

      await runMutation(
        client,
        mutation.delete('w1', null, 'issues', 'v1'),
        undefined,
      );
      expect(repo.deleteMyView).toHaveBeenCalledWith('w1', 'v1');
      expect(repo.deleteView).not.toHaveBeenCalled();
    });

    it('keeps sprint views in a separate cache from issue views', async () => {
      const sprintKey = query.keys.teamViews('w1', 't1', 'sprints');
      client.setQueryData(sprintKey, []);
      repo.createView.mockResolvedValue(
        makeView({ id: 'v9', type: 'sprints' }),
      );

      await runMutation(client, mutation.create('w1', 't1', 'sprints'), {
        name: 'Sprint view',
        type: 'sprints',
        payload: '{}',
      });

      expect(client.getQueryData<View[]>(sprintKey)).toHaveLength(1);
      expect(teamViews()).toEqual(seeded);
    });
  });

  describe('update', () => {
    it('patches the cached view before the request settles', async () => {
      let resolve!: (value: View) => void;
      repo.updateView.mockReturnValue(new Promise<View>((r) => (resolve = r)));

      const pending = runMutation(
        client,
        mutation.update('w1', 't1', 'issues', 'v1'),
        { name: 'Renamed' },
      );
      await flushAsync();

      expect(teamViews()[0].name).toBe('Renamed');

      resolve(makeView());
      await pending;
    });

    it('rolls back a failed update', async () => {
      repo.updateView.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.update('w1', 't1', 'issues', 'v1'), {
        name: 'Renamed',
      });

      expect(teamViews()).toEqual(seeded);
    });
  });

  describe('delete', () => {
    it('removes the view optimistically and restores it on failure', async () => {
      repo.deleteView.mockRejectedValue(new Error('boom'));

      await runMutation(
        client,
        mutation.delete('w1', 't1', 'issues', 'v1'),
        undefined,
      );

      expect(teamViews()).toEqual(seeded);
      expect(repo.deleteView).toHaveBeenCalledWith('w1', 't1', 'v1');
    });

    it('invalidates the list it wrote to', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.deleteView.mockResolvedValue(undefined);

      await runMutation(
        client,
        mutation.delete('w1', 't1', 'issues', 'v1'),
        undefined,
      );

      expect(invalidate).toHaveBeenCalledWith({ queryKey: teamKey });
    });
  });
});
