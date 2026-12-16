import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { TeamRepo } from '@core/api/team-repo';
import { TeamMutation } from '@core/mutations/team-mutation';
import { CurrentUserQuery } from '@core/queries/current-user-query';
import { TeamQuery } from '@core/queries/team-query';
import { Team } from '@_shared/types';
import { makeTeam } from '@testing/fixtures';
import { flushAsync, runMutation } from '@testing/query';

describe('TeamMutation', () => {
  const repo = {
    createTeam: vi.fn(),
    updateTeam: vi.fn(),
    deleteTeam: vi.fn(),
  };

  let mutation: TeamMutation;
  let client: QueryClient;
  let workspaceTeamsKey: readonly unknown[];
  let myTeamsKey: readonly unknown[];
  let teamKey: readonly unknown[];
  let seeded: Team[];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: TeamRepo, useValue: repo }],
    });
    mutation = TestBed.inject(TeamMutation);
    client = TestBed.inject(QueryClient);
    workspaceTeamsKey = TestBed.inject(TeamQuery).keys.workspaceTeams('w1');
    myTeamsKey = TestBed.inject(CurrentUserQuery).keys.myTeams('w1');
    teamKey = TestBed.inject(TeamQuery).keys.team('t1');

    seeded = [makeTeam({ id: 't1', name: 'Core' }), makeTeam({ id: 't2' })];
    client.setQueryData(workspaceTeamsKey, seeded);
    client.setQueryData(myTeamsKey, seeded);
    client.setQueryData(teamKey, seeded[0]);
  });

  const workspaceTeams = () => client.getQueryData<Team[]>(workspaceTeamsKey)!;
  const myTeams = () => client.getQueryData<Team[]>(myTeamsKey)!;
  const team = () => client.getQueryData<Team>(teamKey);

  it('uses one key per operation, not scoped by team', () => {
    expect(mutation.keys.create).toEqual(['team', 'create']);
    expect(mutation.keys.update).toEqual(['team', 'update']);
    expect(mutation.keys.delete).toEqual(['team', 'delete']);
  });

  describe('create', () => {
    it('invalidates both team lists on success', async () => {
      // A new team has to appear in the workspace admin list and in the
      // sidebar's personal list, which are separate caches.
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.createTeam.mockResolvedValue(makeTeam({ id: 't3' }));

      await runMutation(client, mutation.create('w1'), {
        name: 'New',
        teamCode: 'NEW',
        description: '',
      });

      expect(invalidate).toHaveBeenCalledWith({ queryKey: workspaceTeamsKey });
      expect(invalidate).toHaveBeenCalledWith({ queryKey: myTeamsKey });
    });

    it('does not invalidate when the create fails', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.createTeam.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.create('w1'), {
        name: 'New',
        teamCode: 'NEW',
        description: '',
      });

      expect(invalidate).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('patches both lists and the detail cache optimistically', async () => {
      let resolve!: (value: Team) => void;
      repo.updateTeam.mockReturnValue(new Promise<Team>((r) => (resolve = r)));

      const pending = runMutation(client, mutation.update('w1', 't1'), {
        name: 'Renamed',
      });
      await flushAsync();

      expect(workspaceTeams()[0].name).toBe('Renamed');
      expect(myTeams()[0].name).toBe('Renamed');
      expect(team()?.name).toBe('Renamed');

      resolve(makeTeam({ id: 't1', name: 'Renamed' }));
      await pending;
    });

    it('replaces the detail cache with the server response', async () => {
      const fromServer = makeTeam({ id: 't1', name: 'Server name' });
      repo.updateTeam.mockResolvedValue(fromServer);

      await runMutation(client, mutation.update('w1', 't1'), {
        name: 'Renamed',
      });

      expect(team()).toEqual(fromServer);
    });

    it('rolls every cache back when the update fails', async () => {
      repo.updateTeam.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.update('w1', 't1'), {
        name: 'Renamed',
      });

      expect(workspaceTeams()).toEqual(seeded);
      expect(myTeams()).toEqual(seeded);
      expect(team()).toEqual(seeded[0]);
    });

    it('only invalidates the detail cache when the update failed', async () => {
      // On success the server response is authoritative, so refetching the
      // detail would be a wasted round trip.
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.updateTeam.mockResolvedValue(makeTeam({ id: 't1' }));

      await runMutation(client, mutation.update('w1', 't1'), { name: 'A' });
      expect(invalidate).not.toHaveBeenCalledWith({ queryKey: teamKey });

      invalidate.mockClear();
      repo.updateTeam.mockRejectedValue(new Error('boom'));
      await runMutation(client, mutation.update('w1', 't1'), { name: 'B' });
      expect(invalidate).toHaveBeenCalledWith({ queryKey: teamKey });
    });

    it('always invalidates both lists', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.updateTeam.mockResolvedValue(makeTeam({ id: 't1' }));

      await runMutation(client, mutation.update('w1', 't1'), { name: 'A' });

      expect(invalidate).toHaveBeenCalledWith({ queryKey: workspaceTeamsKey });
      expect(invalidate).toHaveBeenCalledWith({ queryKey: myTeamsKey });
    });
  });

  describe('delete', () => {
    it('removes the team from both lists optimistically', async () => {
      let resolve!: () => void;
      repo.deleteTeam.mockReturnValue(new Promise<void>((r) => (resolve = r)));

      const pending = runMutation(client, mutation.delete('w1'), 't1');
      await flushAsync();

      expect(workspaceTeams().map((t) => t.id)).toEqual(['t2']);
      expect(myTeams().map((t) => t.id)).toEqual(['t2']);

      resolve();
      await pending;
      expect(repo.deleteTeam).toHaveBeenCalledWith('w1', 't1');
    });

    it('restores both lists when the delete fails', async () => {
      repo.deleteTeam.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.delete('w1'), 't1');

      expect(workspaceTeams()).toEqual(seeded);
      expect(myTeams()).toEqual(seeded);
    });

    it('tolerates a list that was never cached', async () => {
      client.removeQueries({ queryKey: myTeamsKey });
      repo.deleteTeam.mockResolvedValue(undefined);

      await runMutation(client, mutation.delete('w1'), 't1');

      expect(workspaceTeams().map((t) => t.id)).toEqual(['t2']);
    });
  });
});
