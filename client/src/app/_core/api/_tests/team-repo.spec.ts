import { HttpTestingController } from '@angular/common/http/testing';
import { TeamRepo } from '@core/api/team-repo';
import { makeTeam } from '@testing/fixtures';
import { expectCall, injectRepo } from '@testing/http';

describe('TeamRepo', () => {
  let repo: TeamRepo;
  let http: HttpTestingController;

  beforeEach(() => ({ repo, http } = injectRepo(TeamRepo)));
  afterEach(() => http.verify());

  it('fetches one team by id', async () => {
    const team = makeTeam();

    await expect(
      expectCall(
        http,
        repo.getTeamById('w1', 't1'),
        { method: 'GET', url: '/api/workspaces/w1/teams/t1' },
        team,
      ),
    ).resolves.toEqual(team);
  });

  it('lists the teams of a workspace', async () => {
    await expectCall(http, repo.getWorkspaceTeams('w1'), {
      method: 'GET',
      url: '/api/workspaces/w1/teams',
    });
  });

  it('creates a team', async () => {
    const req = { name: 'Core', teamCode: 'VEL', description: '' };

    await expectCall(http, repo.createTeam('w1', req), {
      method: 'POST',
      url: '/api/workspaces/w1/teams',
      body: req,
    });
  });

  it('patches a team by id', async () => {
    await expectCall(http, repo.updateTeam('w1', 't1', { name: 'Platform' }), {
      method: 'PATCH',
      url: '/api/workspaces/w1/teams/t1',
      body: { name: 'Platform' },
    });
  });

  it('deletes a team by id', async () => {
    await expectCall(http, repo.deleteTeam('w1', 't1'), {
      method: 'DELETE',
      url: '/api/workspaces/w1/teams/t1',
    });
  });

  it('lists team members under the team path', async () => {
    await expectCall(http, repo.getTeamMembers('w1', 't1'), {
      method: 'GET',
      url: '/api/workspaces/w1/teams/t1/members',
    });
  });

  it('adds a team member', async () => {
    const req = { userId: 'u1' } as never;

    await expectCall(http, repo.addTeamMember('w1', 't1', req), {
      method: 'POST',
      url: '/api/workspaces/w1/teams/t1/members',
      body: req,
    });
  });

  it('removes a team member by user id', async () => {
    await expectCall(http, repo.removeTeamMember('w1', 't1', 'u1'), {
      method: 'DELETE',
      url: '/api/workspaces/w1/teams/t1/members/u1',
    });
  });

  it('sets a team member role on the dedicated /role endpoint', async () => {
    const req = { role: 'admin' } as never;

    await expectCall(http, repo.setTeamMemberRole('w1', 't1', 'u1', req), {
      method: 'PATCH',
      url: '/api/workspaces/w1/teams/t1/members/u1/role',
      body: req,
    });
  });
});
