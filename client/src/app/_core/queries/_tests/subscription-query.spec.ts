import { TestBed } from '@angular/core/testing';
import { SubscriptionRepo } from '@core/api/subscription-repo';
import { SubscriptionQuery } from '@core/queries/subscription-query';
import { callQueryFn } from '@testing/query';

const thread = { type: 'issue', id: 'i1' } as const;

describe('SubscriptionQuery', () => {
  const repo = { getSubscription: vi.fn() };
  let query: SubscriptionQuery;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: SubscriptionRepo, useValue: repo }],
    });
    query = TestBed.inject(SubscriptionQuery);
  });

  it('keys the subscription by thread', () => {
    expect(query.keys.subscription(thread)).toEqual([
      'issue-subscription',
      'i1',
    ]);
    expect(query.keys.subscription(thread)).not.toEqual(
      query.keys.subscription({ type: 'issue', id: 'i2' }),
    );
  });

  it('sets no stale time, so the toggle state is always re-checked', () => {
    const options = query.getSubscription('w1', thread);

    expect(options.queryKey).toEqual(query.keys.subscription(thread));
    expect(options.staleTime).toBeUndefined();
  });

  it('passes both the workspace and the thread to the repo', async () => {
    const subscription = { subscribed: true };
    repo.getSubscription.mockResolvedValue(subscription);

    await expect(
      callQueryFn(query.getSubscription('w1', thread)),
    ).resolves.toBe(subscription);
    expect(repo.getSubscription).toHaveBeenCalledWith('w1', thread);
  });
});
