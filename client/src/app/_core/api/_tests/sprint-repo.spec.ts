import { HttpTestingController } from '@angular/common/http/testing';
import { SprintRepo } from '@core/api/sprint-repo';
import { makeSprint } from '@testing/fixtures';
import { expectCall, injectRepo } from '@testing/http';

describe('SprintRepo', () => {
  let repo: SprintRepo;
  let http: HttpTestingController;

  beforeEach(() => ({ repo, http } = injectRepo(SprintRepo)));
  afterEach(() => http.verify());

  it('lists the sprints of a team', async () => {
    const sprints = [makeSprint()];

    await expect(
      expectCall(
        http,
        repo.getTeamSprints('w1', 't1'),
        { method: 'GET', url: '/api/workspaces/w1/teams/t1/sprints' },
        sprints,
      ),
    ).resolves.toEqual(sprints);
  });

  it('uses a separate endpoint for sprints with progress', async () => {
    await expectCall(http, repo.getTeamSprintsWithProgress('w1', 't1'), {
      method: 'GET',
      url: '/api/workspaces/w1/teams/t1/sprints/progress',
    });
  });

  it('creates a sprint under its team', async () => {
    const req = { title: 'Sprint 1' };

    await expectCall(http, repo.createSprint('w1', 't1', req), {
      method: 'POST',
      url: '/api/workspaces/w1/teams/t1/sprints',
      body: req,
    });
  });

  it('patches a sprint by id, scoped to its team', async () => {
    await expectCall(
      http,
      repo.updateSprint('w1', 't1', 'sp1', { title: 'Sprint 2' }),
      {
        method: 'PATCH',
        url: '/api/workspaces/w1/teams/t1/sprints/sp1',
        body: { title: 'Sprint 2' },
      },
    );
  });

  it('clears nullable sprint fields with explicit nulls', async () => {
    await expectCall(
      http,
      repo.updateSprint('w1', 't1', 'sp1', { endDate: null, capacity: null }),
      {
        method: 'PATCH',
        url: '/api/workspaces/w1/teams/t1/sprints/sp1',
        body: { endDate: null, capacity: null },
      },
    );
  });

  it('deletes a sprint by id', async () => {
    await expectCall(http, repo.deleteSprint('w1', 't1', 'sp1'), {
      method: 'DELETE',
      url: '/api/workspaces/w1/teams/t1/sprints/sp1',
    });
  });
});
