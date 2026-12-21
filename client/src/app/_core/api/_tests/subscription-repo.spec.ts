import { HttpTestingController } from '@angular/common/http/testing';
import { SubscriptionRepo } from '@core/api/subscription-repo';
import { expectCall, injectRepo } from '@testing/http';

const thread = { type: 'issue', id: 'i1' } as const;

describe('SubscriptionRepo', () => {
  let repo: SubscriptionRepo;
  let http: HttpTestingController;

  beforeEach(() => ({ repo, http } = injectRepo(SubscriptionRepo)));
  afterEach(() => http.verify());

  const url = '/api/workspaces/w1/issues/i1/subscription';

  it('reads the current subscription', async () => {
    const subscription = { subscribed: true };

    await expect(
      expectCall(
        http,
        repo.getSubscription('w1', thread),
        { method: 'GET', url },
        subscription,
      ),
    ).resolves.toEqual(subscription);
  });

  it('subscribes with an empty body', async () => {
    await expectCall(http, repo.subscribe('w1', thread), {
      method: 'POST',
      url,
      body: {},
    });
  });

  it('unsubscribes on the same path', async () => {
    await expectCall(http, repo.unsubscribe('w1', thread), {
      method: 'DELETE',
      url,
    });
  });
});
