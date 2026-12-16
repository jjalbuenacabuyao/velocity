import { TestBed } from '@angular/core/testing';
import { CurrentUserRepo } from '@core/api/current-user-repo';
import { CurrentUserQuery } from '@core/queries/current-user-query';
import { STALE_TIME } from '@core/config';
import { makeTeam, makeUser, makeWorkspace } from '@testing/fixtures';
import { callQueryFn } from '@testing/query';

describe('CurrentUserQuery', () => {
  const repo = {
    getMe: vi.fn(),
    getMyWorkspaces: vi.fn(),
    getMyTeams: vi.fn(),
    getMyTeamRoles: vi.fn(),
  };
  let query: CurrentUserQuery;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: CurrentUserRepo, useValue: repo }],
    });
    query = TestBed.inject(CurrentUserQuery);
  });

  describe('keys', () => {
    it('uses a bare "me" root for identity, with no user id', () => {
      expect(query.keys.me).toEqual(['me']);
      expect(query.keys.myWorkspaces).toEqual(['me', 'workspaces']);
    });

    it('nests every "me" key under the same prefix', () => {
      // The shared prefix is what lets sign-out drop the whole personal cache
      // with one invalidation.
      for (const key of [
        query.keys.myWorkspaces,
        query.keys.myTeams('w1'),
        query.keys.myTeamRoles('w1'),
      ]) {
        expect(key[0]).toBe('me');
      }
    });

    it('scopes teams and roles by workspace, and keeps them apart', () => {
      expect(query.keys.myTeams('w1')).toEqual(['me', 'teams', 'w1']);
      expect(query.keys.myTeamRoles('w1')).toEqual(['me', 'team-roles', 'w1']);
      expect(query.keys.myTeams('w1')).not.toEqual(query.keys.myTeams('w2'));
      expect(query.keys.myTeams('w1')).not.toEqual(
        query.keys.myTeamRoles('w1'),
      );
    });
  });

  it('wires every operation to its key builder and the shared stale time', () => {
    expect(query.getMe().queryKey).toEqual(query.keys.me);
    expect(query.getMe().staleTime).toBe(STALE_TIME);
    expect(query.getMyWorkspaces().queryKey).toEqual(query.keys.myWorkspaces);
    expect(query.getMyTeams('w1').queryKey).toEqual(query.keys.myTeams('w1'));
    expect(query.getMyTeamRoles('w1').queryKey).toEqual(
      query.keys.myTeamRoles('w1'),
    );
  });

  it('delegates each operation to its own repo method', async () => {
    repo.getMe.mockResolvedValue(makeUser());
    repo.getMyWorkspaces.mockResolvedValue([makeWorkspace()]);
    repo.getMyTeams.mockResolvedValue([makeTeam()]);
    repo.getMyTeamRoles.mockResolvedValue([]);

    await callQueryFn(query.getMe());
    expect(repo.getMe).toHaveBeenCalledWith();

    await callQueryFn(query.getMyWorkspaces());
    expect(repo.getMyWorkspaces).toHaveBeenCalledWith();

    await callQueryFn(query.getMyTeams('w1'));
    expect(repo.getMyTeams).toHaveBeenCalledWith('w1');

    await callQueryFn(query.getMyTeamRoles('w1'));
    expect(repo.getMyTeamRoles).toHaveBeenCalledWith('w1');
  });
});
