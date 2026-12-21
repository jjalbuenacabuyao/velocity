import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query';
import { SubscriptionRepo } from '@core/api/subscription-repo';
import { SubscriptionMutation } from '@core/mutations/subscription-mutation';
import { SubscriptionQuery } from '@core/queries/subscription-query';
import { flushAsync, runMutation } from '@testing/query';

const thread = { type: 'issue', id: 'i1' } as const;

describe('SubscriptionMutation', () => {
  const repo = { subscribe: vi.fn(), unsubscribe: vi.fn() };

  let mutation: SubscriptionMutation;
  let client: QueryClient;
  let key: readonly unknown[];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: SubscriptionRepo, useValue: repo }],
    });
    mutation = TestBed.inject(SubscriptionMutation);
    client = TestBed.inject(QueryClient);
    key = TestBed.inject(SubscriptionQuery).keys.subscription(thread);
  });

  const cached = () => client.getQueryData<{ subscribed: boolean }>(key);

  it('scopes both keys by thread', () => {
    expect(mutation.keys.subscribe(thread)).toEqual([
      'issue',
      'subscribe',
      'i1',
    ]);
    expect(mutation.keys.unsubscribe(thread)).toEqual([
      'issue',
      'unsubscribe',
      'i1',
    ]);
    expect(mutation.keys.subscribe(thread)).not.toEqual(
      mutation.keys.unsubscribe(thread),
    );
  });

  describe('subscribe', () => {
    it('flips the toggle before the request settles', async () => {
      client.setQueryData(key, { subscribed: false });
      let resolve!: () => void;
      repo.subscribe.mockReturnValue(new Promise<void>((r) => (resolve = r)));

      const pending = runMutation(
        client,
        mutation.subscribe('w1', thread),
        undefined,
      );
      await flushAsync();

      expect(cached()).toEqual({ subscribed: true });

      resolve();
      await pending;
      expect(repo.subscribe).toHaveBeenCalledWith('w1', thread);
    });

    it('rolls back on failure', async () => {
      client.setQueryData(key, { subscribed: false });
      repo.subscribe.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.subscribe('w1', thread), undefined);

      expect(cached()).toEqual({ subscribed: false });
    });

    it('leaves the optimistic value in place when nothing was cached', async () => {
      repo.subscribe.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.subscribe('w1', thread), undefined);

      expect(cached()).toEqual({ subscribed: true });
    });

    it('invalidates on settle', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.subscribe.mockResolvedValue(undefined);

      await runMutation(client, mutation.subscribe('w1', thread), undefined);

      expect(invalidate).toHaveBeenCalledWith({ queryKey: key });
    });
  });

  describe('unsubscribe', () => {
    it('flips the toggle off optimistically', async () => {
      client.setQueryData(key, { subscribed: true });
      repo.unsubscribe.mockResolvedValue(undefined);

      await runMutation(client, mutation.unsubscribe('w1', thread), undefined);

      expect(cached()).toEqual({ subscribed: false });
      expect(repo.unsubscribe).toHaveBeenCalledWith('w1', thread);
    });

    it('rolls back on failure', async () => {
      client.setQueryData(key, { subscribed: true });
      repo.unsubscribe.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.unsubscribe('w1', thread), undefined);

      expect(cached()).toEqual({ subscribed: true });
    });
  });
});
