import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { IssueSubscriptionRepo } from '@core/api/issue-subscription-repo';
import { IssueSubscriptionMutation } from '@core/mutations/issue-subscription-mutation';
import { IssueSubscriptionQuery } from '@core/queries/issue-subscription-query';
import { flushAsync, runMutation } from '@testing/query';

describe('IssueSubscriptionMutation', () => {
  const repo = { subscribe: vi.fn(), unsubscribe: vi.fn() };

  let mutation: IssueSubscriptionMutation;
  let client: QueryClient;
  let key: readonly unknown[];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: IssueSubscriptionRepo, useValue: repo }],
    });
    mutation = TestBed.inject(IssueSubscriptionMutation);
    client = TestBed.inject(QueryClient);
    key = TestBed.inject(IssueSubscriptionQuery).keys.subscription('i1');
  });

  const cached = () => client.getQueryData<{ subscribed: boolean }>(key);

  it('scopes both keys by issue', () => {
    expect(mutation.keys.subscribe('i1')).toEqual(['issue', 'subscribe', 'i1']);
    expect(mutation.keys.unsubscribe('i1')).toEqual([
      'issue',
      'unsubscribe',
      'i1',
    ]);
    expect(mutation.keys.subscribe('i1')).not.toEqual(
      mutation.keys.unsubscribe('i1'),
    );
  });

  describe('subscribe', () => {
    it('flips the toggle before the request settles', async () => {
      client.setQueryData(key, { subscribed: false });
      let resolve!: () => void;
      repo.subscribe.mockReturnValue(new Promise<void>((r) => (resolve = r)));

      const pending = runMutation(
        client,
        mutation.subscribe('w1', 'i1'),
        undefined,
      );
      await flushAsync();

      expect(cached()).toEqual({ subscribed: true });

      resolve();
      await pending;
      expect(repo.subscribe).toHaveBeenCalledWith('w1', 'i1');
    });

    it('rolls back on failure', async () => {
      client.setQueryData(key, { subscribed: false });
      repo.subscribe.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.subscribe('w1', 'i1'), undefined);

      expect(cached()).toEqual({ subscribed: false });
    });

    it('leaves the optimistic value in place when nothing was cached', async () => {
      // With no snapshot to restore, the rollback is a no-op — the invalidation
      // on settle is what reconciles the truth.
      repo.subscribe.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.subscribe('w1', 'i1'), undefined);

      expect(cached()).toEqual({ subscribed: true });
    });

    it('invalidates on settle', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.subscribe.mockResolvedValue(undefined);

      await runMutation(client, mutation.subscribe('w1', 'i1'), undefined);

      expect(invalidate).toHaveBeenCalledWith({ queryKey: key });
    });
  });

  describe('unsubscribe', () => {
    it('flips the toggle off optimistically', async () => {
      client.setQueryData(key, { subscribed: true });
      repo.unsubscribe.mockResolvedValue(undefined);

      await runMutation(client, mutation.unsubscribe('w1', 'i1'), undefined);

      expect(cached()).toEqual({ subscribed: false });
      expect(repo.unsubscribe).toHaveBeenCalledWith('w1', 'i1');
    });

    it('rolls back on failure', async () => {
      client.setQueryData(key, { subscribed: true });
      repo.unsubscribe.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.unsubscribe('w1', 'i1'), undefined);

      expect(cached()).toEqual({ subscribed: true });
    });
  });
});
