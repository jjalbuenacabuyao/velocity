import { HttpTestingController } from '@angular/common/http/testing';
import { UserRepo } from '@core/api/user-repo';
import { makeUser } from '@testing/fixtures';
import { expectCall, injectRepo } from '@testing/http';

describe('UserRepo', () => {
  let repo: UserRepo;
  let http: HttpTestingController;

  beforeEach(() => ({ repo, http } = injectRepo(UserRepo)));
  afterEach(() => http.verify());

  it('provisions the signed-in user against /api/signup', async () => {
    const req = {
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.com',
    };
    const user = makeUser(req);

    await expect(
      expectCall(
        http,
        repo.signUp(req),
        { method: 'POST', url: '/api/signup', body: req },
        user,
      ),
    ).resolves.toEqual(user);
  });

  it('lists the members of a workspace', async () => {
    await expectCall(http, repo.getWorkspaceMembers('w1'), {
      method: 'GET',
      url: '/api/workspaces/w1/members',
    });
  });

  it('adds a workspace member', async () => {
    const req = { email: 'new@example.com', role: 'member' } as never;

    await expectCall(http, repo.addWorkspaceMember('w1', req), {
      method: 'POST',
      url: '/api/workspaces/w1/members',
      body: req,
    });
  });

  it('patches a member role by user id', async () => {
    const req = { role: 'admin' } as never;

    await expectCall(http, repo.updateWorkspaceMemberRole('w1', 'u1', req), {
      method: 'PATCH',
      url: '/api/workspaces/w1/members/u1',
      body: req,
    });
  });

  it('removes a workspace member by user id', async () => {
    await expectCall(http, repo.removeWorkspaceMember('w1', 'u1'), {
      method: 'DELETE',
      url: '/api/workspaces/w1/members/u1',
    });
  });
});
