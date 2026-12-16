import { HttpTestingController } from '@angular/common/http/testing';
import { PriorityLevelRepo } from '@core/api/priority-level-repo';
import { makePriorityLevel } from '@testing/fixtures';
import { expectCall, injectRepo } from '@testing/http';

describe('PriorityLevelRepo', () => {
  let repo: PriorityLevelRepo;
  let http: HttpTestingController;

  beforeEach(() => ({ repo, http } = injectRepo(PriorityLevelRepo)));
  afterEach(() => http.verify());

  it('lists the priority levels of a workspace', async () => {
    const levels = [makePriorityLevel()];

    await expect(
      expectCall(
        http,
        repo.getWorkspacePriotityLevels('w1'),
        { method: 'GET', url: '/api/workspaces/w1/priority-levels' },
        levels,
      ),
    ).resolves.toEqual(levels);
  });

  it('creates a priority level', async () => {
    const req = { name: 'High', icon: 'signal-high', order: 'a', color: 'red' };

    await expectCall(http, repo.createPriorityLevel('w1', req), {
      method: 'POST',
      url: '/api/workspaces/w1/priority-levels',
      body: req,
    });
  });

  it('patches a priority level by id', async () => {
    await expectCall(
      http,
      repo.updatePriorityLevel('w1', 'p1', { name: 'Urgent' }),
      {
        method: 'PATCH',
        url: '/api/workspaces/w1/priority-levels/p1',
        body: { name: 'Urgent' },
      },
    );
  });

  it('deletes a priority level by id', async () => {
    await expectCall(http, repo.deletePriorityLevel('w1', 'p1'), {
      method: 'DELETE',
      url: '/api/workspaces/w1/priority-levels/p1',
    });
  });
});
