import { HttpTestingController } from '@angular/common/http/testing';
import { CurrentUserRepo } from '@core/api/current-user-repo';
import { makeTeam, makeUser, makeWorkspace } from '@testing/fixtures';
import { expectCall, injectRepo } from '@testing/http';

describe('CurrentUserRepo', () => {
  let repo: CurrentUserRepo;
  let http: HttpTestingController;

  beforeEach(() => ({ repo, http } = injectRepo(CurrentUserRepo)));
  afterEach(() => http.verify());

  it('fetches the current user with no id in the path', async () => {
    // Identity comes from the bearer token, so /api/me never carries a user id.
    const user = makeUser();

    await expect(
      expectCall(http, repo.getMe(), { method: 'GET', url: '/api/me' }, user),
    ).resolves.toEqual(user);
  });

  it('patches the current user', async () => {
    await expectCall(http, repo.updateMe({ thumbnail: 'https://cdn/x.png' }), {
      method: 'PATCH',
      url: '/api/me',
      body: { thumbnail: 'https://cdn/x.png' },
    });
  });

  it('clears the thumbnail with an explicit null', async () => {
    await expectCall(http, repo.updateMe({ thumbnail: null }), {
      method: 'PATCH',
      url: '/api/me',
      body: { thumbnail: null },
    });
  });

  it('deletes the current user', async () => {
    await expectCall(http, repo.deleteMe(), {
      method: 'DELETE',
      url: '/api/me',
    });
  });

  it('lists the workspaces the user belongs to', async () => {
    const workspaces = [makeWorkspace()];

    await expect(
      expectCall(
        http,
        repo.getMyWorkspaces(),
        { method: 'GET', url: '/api/me/workspaces' },
        workspaces,
      ),
    ).resolves.toEqual(workspaces);
  });

  it('scopes the user teams to a workspace via query param', async () => {
    const teams = [makeTeam()];

    await expect(
      expectCall(
        http,
        repo.getMyTeams('w1'),
        { method: 'GET', url: '/api/me/teams?workspaceId=w1' },
        teams,
      ),
    ).resolves.toEqual(teams);
  });

  it('scopes the user team roles to a workspace via query param', async () => {
    await expectCall(http, repo.getMyTeamRoles('w1'), {
      method: 'GET',
      url: '/api/me/team-roles?workspaceId=w1',
    });
  });
});
