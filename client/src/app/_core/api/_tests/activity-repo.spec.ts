import { HttpTestingController } from '@angular/common/http/testing';
import { ActivityRepo } from '@core/api/activity-repo';
import { expectCall, injectRepo } from '@testing/http';

const thread = { type: 'issue', id: 'i1' } as const;

describe('ActivityRepo', () => {
  let repo: ActivityRepo;
  let http: HttpTestingController;

  beforeEach(() => ({ repo, http } = injectRepo(ActivityRepo)));
  afterEach(() => http.verify());

  it('lists the activities of a thread', async () => {
    const activities = [{ id: 'a1' }];

    await expect(
      expectCall(
        http,
        repo.getActivities('w1', thread),
        { method: 'GET', url: '/api/workspaces/w1/issues/i1/activities' },
        activities,
      ),
    ).resolves.toEqual(activities);
  });

  it('resolves with an empty list when there is no activity', async () => {
    await expect(
      expectCall(
        http,
        repo.getActivities('w1', thread),
        { method: 'GET', url: '/api/workspaces/w1/issues/i1/activities' },
        [],
      ),
    ).resolves.toEqual([]);
  });
});
