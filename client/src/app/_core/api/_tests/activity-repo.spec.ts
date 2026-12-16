import { HttpTestingController } from '@angular/common/http/testing';
import { ActivityRepo } from '@core/api/activity-repo';
import { expectCall, injectRepo } from '@testing/http';

describe('ActivityRepo', () => {
  let repo: ActivityRepo;
  let http: HttpTestingController;

  beforeEach(() => ({ repo, http } = injectRepo(ActivityRepo)));
  afterEach(() => http.verify());

  it('lists the activities of an issue', async () => {
    const activities = [{ id: 'a1' }];

    await expect(
      expectCall(
        http,
        repo.getIssueActivities('w1', 'i1'),
        { method: 'GET', url: '/api/workspaces/w1/issues/i1/activities' },
        activities,
      ),
    ).resolves.toEqual(activities);
  });

  it('resolves with an empty list when there is no activity', async () => {
    await expect(
      expectCall(
        http,
        repo.getIssueActivities('w1', 'i1'),
        { method: 'GET', url: '/api/workspaces/w1/issues/i1/activities' },
        [],
      ),
    ).resolves.toEqual([]);
  });
});
