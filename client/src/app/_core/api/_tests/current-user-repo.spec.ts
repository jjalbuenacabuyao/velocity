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

  it('uploads a profile picture as a form', async () => {
    const picture = new Blob(['jpeg'], { type: 'image/jpeg' });

    const call = repo.uploadThumbnail(picture);
    const request = http.expectOne('/api/me/thumbnail');
    request.flush(makeUser());
    await call;

    expect(request.request.method).toBe('POST');
    expect((request.request.body as FormData).get('thumbnail')).toBeInstanceOf(
      Blob,
    );
  });

  it('removes the profile picture', async () => {
    await expectCall(http, repo.removeThumbnail(), {
      method: 'DELETE',
      url: '/api/me/thumbnail',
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
