import { HttpTestingController } from '@angular/common/http/testing';
import { IssueSubscriptionRepo } from '@core/api/issue-subscription-repo';
import { expectCall, injectRepo } from '@testing/http';

describe('IssueSubscriptionRepo', () => {
  let repo: IssueSubscriptionRepo;
  let http: HttpTestingController;

  beforeEach(() => ({ repo, http } = injectRepo(IssueSubscriptionRepo)));
  afterEach(() => http.verify());

  const url = '/api/workspaces/w1/issues/i1/subscription';

  it('reads the current subscription', async () => {
    const subscription = { subscribed: true };

    await expect(
      expectCall(
        http,
        repo.getSubscription('w1', 'i1'),
        { method: 'GET', url },
        subscription,
      ),
    ).resolves.toEqual(subscription);
  });

  it('subscribes with an empty body', async () => {
    await expectCall(http, repo.subscribe('w1', 'i1'), {
      method: 'POST',
      url,
      body: {},
    });
  });

  it('unsubscribes on the same path', async () => {
    // Subscribe and unsubscribe are the same resource, distinguished only by
    // the verb — a regression here would silently no-op the toggle.
    await expectCall(http, repo.unsubscribe('w1', 'i1'), {
      method: 'DELETE',
      url,
    });
  });
});
