import { TestBed } from '@angular/core/testing';
import { IssueSubscriptionRepo } from '@core/api/issue-subscription-repo';
import { IssueSubscriptionQuery } from '@core/queries/issue-subscription-query';
import { callQueryFn } from '@testing/query';

describe('IssueSubscriptionQuery', () => {
  const repo = { getSubscription: vi.fn() };
  let query: IssueSubscriptionQuery;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: IssueSubscriptionRepo, useValue: repo }],
    });
    query = TestBed.inject(IssueSubscriptionQuery);
  });

  it('keys the subscription by issue', () => {
    expect(query.keys.subscription('i1')).toEqual(['issue-subscription', 'i1']);
    expect(query.keys.subscription('i1')).not.toEqual(
      query.keys.subscription('i2'),
    );
  });

  it('sets no stale time, so the toggle state is always re-checked', () => {
    // Unlike the reference data queries, subscription state must not sit stale
    // for two minutes after the user toggles it elsewhere.
    const options = query.getSubscription('w1', 'i1');

    expect(options.queryKey).toEqual(query.keys.subscription('i1'));
    expect(options.staleTime).toBeUndefined();
  });

  it('passes both the workspace and the issue to the repo', async () => {
    const subscription = { subscribed: true };
    repo.getSubscription.mockResolvedValue(subscription);

    await expect(callQueryFn(query.getSubscription('w1', 'i1'))).resolves.toBe(
      subscription,
    );
    expect(repo.getSubscription).toHaveBeenCalledWith('w1', 'i1');
  });
});
