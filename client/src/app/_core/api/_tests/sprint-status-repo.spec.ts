import { HttpTestingController } from '@angular/common/http/testing';
import { SprintStatusRepo } from '@core/api/sprint-status-repo';
import { SprintStatusType } from '@_shared/types';
import { makeSprintStatus } from '@testing/fixtures';
import { expectCall, injectRepo } from '@testing/http';

describe('SprintStatusRepo', () => {
  let repo: SprintStatusRepo;
  let http: HttpTestingController;

  beforeEach(() => ({ repo, http } = injectRepo(SprintStatusRepo)));
  afterEach(() => http.verify());

  it('lists the sprint statuses of a workspace', async () => {
    const statuses = [makeSprintStatus()];

    await expect(
      expectCall(
        http,
        repo.getWorkspaceSprintStatuses('w1'),
        { method: 'GET', url: '/api/workspaces/w1/sprint-statuses' },
        statuses,
      ),
    ).resolves.toEqual(statuses);
  });

  it('creates a sprint status', async () => {
    const req = {
      name: 'Active',
      order: 'm',
      sprintStatusType: SprintStatusType.Active,
      color: 'green',
    };

    await expectCall(http, repo.createSprintStatus('w1', req), {
      method: 'POST',
      url: '/api/workspaces/w1/sprint-statuses',
      body: req,
    });
  });

  it('patches a sprint status by id', async () => {
    await expectCall(
      http,
      repo.updateSprintStatus('w1', 'ss1', { name: 'Closed' }),
      {
        method: 'PATCH',
        url: '/api/workspaces/w1/sprint-statuses/ss1',
        body: { name: 'Closed' },
      },
    );
  });

  it('deletes a sprint status by id', async () => {
    await expectCall(http, repo.deleteSprintStatus('w1', 'ss1'), {
      method: 'DELETE',
      url: '/api/workspaces/w1/sprint-statuses/ss1',
    });
  });
});
