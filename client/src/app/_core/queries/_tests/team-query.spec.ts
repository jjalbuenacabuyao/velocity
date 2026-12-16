import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { TeamRepo } from '@core/api/team-repo';
import { CurrentUserQuery } from '@core/queries/current-user-query';
import { TeamQuery } from '@core/queries/team-query';
import { STALE_TIME } from '@core/config';
import { makeTeam } from '@testing/fixtures';
import { callQueryFn } from '@testing/query';

describe('TeamQuery', () => {
  const repo = {
    getTeamById: vi.fn(),
    getWorkspaceTeams: vi.fn(),
    getTeamMembers: vi.fn(),
  };
  let query: TeamQuery;
  let client: QueryClient;
  let currentUserQuery: CurrentUserQuery;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: TeamRepo, useValue: repo }],
    });
    query = TestBed.inject(TeamQuery);
    client = TestBed.inject(QueryClient);
    currentUserQuery = TestBed.inject(CurrentUserQuery);
  });

  describe('keys', () => {
    it('keys a team by its id alone, not by workspace', () => {
      expect(query.keys.team('t1')).toEqual(['teams', 't1']);
      expect(query.keys.team('t1')).not.toEqual(query.keys.team('t2'));
    });

    it('scopes the team list under its workspace', () => {
      expect(query.keys.workspaceTeams('w1')).toEqual([
        'workspaces',
        'w1',
        'teams',
      ]);
    });

    it('nests members under the team key', () => {
      expect(query.keys.teamMembers('t1')).toEqual([
        ...query.keys.team('t1'),
        'members',
      ]);
    });
  });

  it('wires every operation to its key builder and the shared stale time', () => {
    expect(query.getTeamById('w1', 't1').queryKey).toEqual(
      query.keys.team('t1'),
    );
    expect(query.getTeamById('w1', 't1').staleTime).toBe(STALE_TIME);
    expect(query.getWorkspaceTeams('w1').queryKey).toEqual(
      query.keys.workspaceTeams('w1'),
    );
    expect(query.getTeamMembers('w1', 't1').queryKey).toEqual(
      query.keys.teamMembers('t1'),
    );
  });

  it('delegates each operation to its own repo method', async () => {
    repo.getTeamById.mockResolvedValue(makeTeam());
    repo.getWorkspaceTeams.mockResolvedValue([]);
    repo.getTeamMembers.mockResolvedValue([]);

    await callQueryFn(query.getTeamById('w1', 't1'));
    expect(repo.getTeamById).toHaveBeenCalledWith('w1', 't1');

    await callQueryFn(query.getWorkspaceTeams('w1'));
    expect(repo.getWorkspaceTeams).toHaveBeenCalledWith('w1');

    await callQueryFn(query.getTeamMembers('w1', 't1'));
    expect(repo.getTeamMembers).toHaveBeenCalledWith('w1', 't1');
  });

  describe('seeding a single team from an already-cached list', () => {
    // Navigating from a team list into a team should render instantly rather
    // than flashing a spinner, so the detail query borrows the list entry.
    const team = makeTeam({ id: 't1', name: 'Core' });

    it('seeds from the workspace team list', () => {
      client.setQueryData(query.keys.workspaceTeams('w1'), [team]);

      const options = query.getTeamById('w1', 't1');

      expect((options.initialData as () => unknown)()).toEqual(team);
    });

    it('falls back to the personal team list', () => {
      client.setQueryData(currentUserQuery.keys.myTeams('w1'), [team]);

      const options = query.getTeamById('w1', 't1');

      expect((options.initialData as () => unknown)()).toEqual(team);
    });

    it('prefers the workspace list when both are cached', () => {
      client.setQueryData(query.keys.workspaceTeams('w1'), [
        makeTeam({ id: 't1', name: 'From workspace list' }),
      ]);
      client.setQueryData(currentUserQuery.keys.myTeams('w1'), [
        makeTeam({ id: 't1', name: 'From my teams' }),
      ]);

      const seeded = (
        query.getTeamById('w1', 't1').initialData as () => { name: string }
      )();

      expect(seeded.name).toBe('From workspace list');
    });

    it('seeds nothing when no cached list holds that team', () => {
      client.setQueryData(query.keys.workspaceTeams('w1'), [
        makeTeam({ id: 'other' }),
      ]);

      expect(
        (query.getTeamById('w1', 't1').initialData as () => unknown)(),
      ).toBeUndefined();
    });

    it('seeds nothing when the cache is empty', () => {
      expect(
        (query.getTeamById('w1', 't1').initialData as () => unknown)(),
      ).toBeUndefined();
    });

    it('carries the list freshness across, so the seed can go stale', () => {
      client.setQueryData(query.keys.workspaceTeams('w1'), [team]);

      const updatedAt = (
        query.getTeamById('w1', 't1').initialDataUpdatedAt as () =>
          | number
          | undefined
      )();

      expect(updatedAt).toBe(
        client.getQueryState(query.keys.workspaceTeams('w1'))?.dataUpdatedAt,
      );
      expect(updatedAt).toEqual(expect.any(Number));
    });

    it('reports no freshness when nothing was seeded', () => {
      expect(
        (
          query.getTeamById('w1', 't1').initialDataUpdatedAt as () =>
            | number
            | undefined
        )(),
      ).toBeUndefined();
    });
  });
});
