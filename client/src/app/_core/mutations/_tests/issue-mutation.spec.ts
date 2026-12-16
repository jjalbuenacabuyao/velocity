import { TestBed } from '@angular/core/testing';
import {
  InfiniteData,
  QueryClient,
} from '@tanstack/angular-query-experimental';
import { IssueRepo } from '@core/api/issue-repo';
import { IssueMutation } from '@core/mutations/issue-mutation';
import { IssueQuery } from '@core/queries/issue-query';
import { Issue, IssueListPage, UpdateIssueRequest } from '@_shared/types';
import { makeIssue } from '@testing/fixtures';
import { flushAsync, runMutation } from '@testing/query';

/**
 * `isAbortError` tests `error instanceof Error`. jsdom's DOMException comes
 * from a different realm than Node's Error, so `new DOMException(...)` fails
 * that check here even though it passes in a browser. The repo's own fallback
 * (`createAbortError`) builds exactly this shape, so use it instead.
 */
function abortError() {
  const error = new Error('Aborted');
  error.name = 'AbortError';

  return error;
}

describe('IssueMutation', () => {
  const repo = {
    createIssue: vi.fn(),
    updateIssue: vi.fn(),
    updateIssueDependencies: vi.fn(),
    deleteIssue: vi.fn(),
  };

  let mutation: IssueMutation;
  let query: IssueQuery;
  let client: QueryClient;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: IssueRepo, useValue: repo }],
    });
    mutation = TestBed.inject(IssueMutation);
    query = TestBed.inject(IssueQuery);
    client = TestBed.inject(QueryClient);
  });

  describe('keys', () => {
    it('gives each operation its own namespaced key', () => {
      expect(mutation.keys.create).toEqual(['issue', 'create']);
      expect(mutation.keys.update).toEqual(['issue', 'update']);
      expect(mutation.keys.updateDependencies).toEqual([
        'issue',
        'update-dependencies',
      ]);
      expect(mutation.keys.delete).toEqual(['issue', 'delete']);
    });
  });

  describe('create', () => {
    const req = {
      title: 'New',
      description: '',
      statusId: 's1',
      teamId: 't1',
    } as never;

    it('appends after the last issue of the team', async () => {
      client.setQueryData(query.keys.teamIssues('t1'), [
        makeIssue({ id: 'i1', order: 'a' }),
        makeIssue({ id: 'i2', order: 'm' }),
      ]);
      repo.createIssue.mockResolvedValue(makeIssue({ id: 'i3' }));

      await runMutation(client, mutation.create('w1'), req);

      const sent = repo.createIssue.mock.calls[0][1];
      expect(sent.order > 'm').toBe(true);
    });

    it('seeds a mid-range order when the team has no issues yet', async () => {
      repo.createIssue.mockResolvedValue(makeIssue({ id: 'i1' }));

      await runMutation(client, mutation.create('w1'), req);

      expect(repo.createIssue.mock.calls[0][1].order).toBe('m');
    });

    it('picks the highest order, not the last array element', async () => {
      // The cached list is not necessarily sorted, so a naive `at(-1)` would
      // insert the new issue in the middle of the board.
      client.setQueryData(query.keys.teamIssues('t1'), [
        makeIssue({ id: 'i1', order: 'z' }),
        makeIssue({ id: 'i2', order: 'a' }),
      ]);
      repo.createIssue.mockResolvedValue(makeIssue({ id: 'i3' }));

      await runMutation(client, mutation.create('w1'), req);

      expect(repo.createIssue.mock.calls[0][1].order > 'z').toBe(true);
    });

    it('adds the created issue to the cached team list', async () => {
      const existing = makeIssue({ id: 'i1', order: 'a' });
      client.setQueryData(query.keys.teamIssues('t1'), [existing]);
      const created = makeIssue({ id: 'i3' });
      repo.createIssue.mockResolvedValue(created);

      await runMutation(client, mutation.create('w1'), req);

      expect(
        client
          .getQueryData<Issue[]>(query.keys.teamIssues('t1'))!
          .map((issue) => issue.id),
      ).toEqual(['i1', 'i3']);
    });

    it('leaves caches that were never populated alone', async () => {
      const created = makeIssue({ id: 'i3' });
      repo.createIssue.mockResolvedValue(created);

      await runMutation(client, mutation.create('w1'), req);

      expect(client.getQueryData(query.keys.teamIssues('t1'))).toBeUndefined();
      expect(client.getQueryData(query.keys.issue('i3'))).toBeUndefined();
    });
  });

  describe('update — optimistic team-list patch', () => {
    let seeded: Issue[];

    beforeEach(() => {
      seeded = [
        makeIssue({ id: 'i1', title: 'First' }),
        makeIssue({ id: 'i2', title: 'Second' }),
      ];
      client.setQueryData(query.keys.teamIssues('t1'), seeded);
    });

    const teamIssues = () =>
      client.getQueryData<Issue[]>(query.keys.teamIssues('t1'))!;

    it('patches the matching issue before the request settles', async () => {
      let resolve!: () => void;
      repo.updateIssue.mockReturnValue(new Promise<void>((r) => (resolve = r)));

      const pending = runMutation(client, mutation.update('w1', 'i1', 't1'), {
        title: 'Edited',
      });
      await flushAsync();

      expect(teamIssues()[0].title).toBe('Edited');
      expect(teamIssues()[1].title).toBe('Second');

      resolve();
      await pending;
    });

    it('rolls the list back when the request fails', async () => {
      repo.updateIssue.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.update('w1', 'i1', 't1'), {
        title: 'Edited',
      });

      expect(teamIssues()).toEqual(seeded);
    });

    it('does not roll back when the failure is an abort', async () => {
      // An abort means a newer edit superseded this one — restoring the
      // snapshot would wipe out the newer optimistic value.
      repo.updateIssue.mockRejectedValue(abortError());

      await runMutation(client, mutation.update('w1', 'i1', 't1'), {
        title: 'Edited',
      });

      expect(teamIssues()[0].title).toBe('Edited');
    });

    it('skips the team cache entirely when no team is in scope', async () => {
      repo.updateIssue.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.update('w1', 'i1'), {
        title: 'Edited',
      });

      expect(teamIssues()).toEqual(seeded);
    });
  });

  describe('update — abort de-duplication', () => {
    /** Captures the AbortSignal handed to each repo call. */
    function captureSignals() {
      const signals: AbortSignal[] = [];
      repo.updateIssue.mockImplementation(
        (_w: string, _i: string, _r: unknown, signal: AbortSignal) => {
          signals.push(signal);
          return new Promise(() => {});
        },
      );

      return signals;
    }

    const mutationFn = (issueId = 'i1') =>
      mutation.update('w1', issueId, 't1').mutationFn as (
        req: UpdateIssueRequest,
      ) => Promise<unknown>;

    it('aborts the previous call when the same field is edited again', async () => {
      const signals = captureSignals();
      const send = mutationFn();

      void send({ title: 'a' });
      void send({ title: 'b' });

      expect(signals[0].aborted).toBe(true);
      expect(signals[1].aborted).toBe(false);
    });

    it('leaves edits to different fields running side by side', async () => {
      const signals = captureSignals();
      const send = mutationFn();

      void send({ title: 'a' });
      void send({ statusId: 's2' });

      expect(signals[0].aborted).toBe(false);
      expect(signals[1].aborted).toBe(false);
    });

    it('treats the same field set in a different order as one edit', async () => {
      // The key sorts its field names, so `{title, statusId}` and
      // `{statusId, title}` collapse to the same in-flight slot.
      const signals = captureSignals();
      const send = mutationFn();

      void send({ title: 'a', statusId: 's2' });
      void send({ statusId: 's3', title: 'b' });

      expect(signals[0].aborted).toBe(true);
      expect(signals[1].aborted).toBe(false);
    });

    it('keeps edits to different issues independent', async () => {
      const signals = captureSignals();

      void mutationFn('i1')({ title: 'a' });
      void mutationFn('i2')({ title: 'b' });

      expect(signals[0].aborted).toBe(false);
      expect(signals[1].aborted).toBe(false);
    });

    it('clears the slot once a call settles, so the next one is not aborted', async () => {
      const signals: AbortSignal[] = [];
      repo.updateIssue.mockImplementation(
        (_w: string, _i: string, _r: unknown, signal: AbortSignal) => {
          signals.push(signal);
          return Promise.resolve(undefined);
        },
      );
      const send = mutationFn();

      await send({ title: 'a' });
      await send({ title: 'b' });

      expect(signals[0].aborted).toBe(false);
      expect(signals[1].aborted).toBe(false);
    });
  });

  describe('update — infinite list caches', () => {
    const pagedKey = [
      'issue',
      'team',
      't1',
      'list',
      {},
      'list',
      'none',
      'shared',
    ];

    function seedPaged(issues: Issue[]) {
      client.setQueryData<InfiniteData<IssueListPage>>(pagedKey, {
        pages: [{ items: issues, nextCursor: null }],
        pageParams: [null],
      });
    }

    const pagedItems = () =>
      client.getQueryData<InfiniteData<IssueListPage>>(pagedKey)!.pages[0]
        .items;

    it('patches the matching row inside a paginated feed', async () => {
      seedPaged([makeIssue({ id: 'i1', title: 'First' })]);
      repo.updateIssue.mockResolvedValue(undefined);

      await runMutation(client, mutation.update('w1', 'i1', 't1'), {
        title: 'Edited',
      });

      expect(pagedItems()[0].title).toBe('Edited');
    });

    it('leaves feeds that do not hold the issue untouched', async () => {
      const other = makeIssue({ id: 'i9', title: 'Other' });
      seedPaged([other]);
      const before = client.getQueryData(pagedKey);
      repo.updateIssue.mockResolvedValue(undefined);

      await runMutation(client, mutation.update('w1', 'i1', 't1'), {
        title: 'Edited',
      });

      expect(client.getQueryData(pagedKey)).toBe(before);
    });

    it('ignores cache entries that are not infinite data', async () => {
      client.setQueryData(query.keys.issue('i1'), makeIssue({ id: 'i1' }));
      repo.updateIssue.mockResolvedValue(undefined);

      await expect(
        runMutation(client, mutation.update('w1', 'i1', 't1'), {
          title: 'Edited',
        }),
      ).resolves.not.toThrow();
    });

    it('invalidates only the affected list/summary caches on failure', async () => {
      // The optimistic patch is reconciled here — but scoped, not as a broad
      // ['issue'] sweep.
      seedPaged([makeIssue({ id: 'i1' })]);
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.updateIssue.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.update('w1', 'i1', 't1'), {
        title: 'Edited',
      });

      const predicate = invalidate.mock.calls.at(-1)?.[0]?.predicate as (q: {
        queryKey: readonly unknown[];
      }) => boolean;
      expect(predicate({ queryKey: pagedKey })).toBe(true);
      expect(
        predicate({ queryKey: ['issue', 'team', 't1', 'summary', {}] }),
      ).toBe(true);
      expect(predicate({ queryKey: ['issue', 'team', 't2', 'list', {}] })).toBe(
        false,
      );
      expect(predicate({ queryKey: query.keys.issue('i1') })).toBe(false);
      expect(predicate({ queryKey: ['workspaces', 'w1', 'statuses'] })).toBe(
        false,
      );
    });

    it('matches the personal feed by workspace instead of team', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.updateIssue.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.update('w1', 'i1'), {
        title: 'Edited',
      });

      const predicate = invalidate.mock.calls.at(-1)?.[0]?.predicate as (q: {
        queryKey: readonly unknown[];
      }) => boolean;
      expect(predicate({ queryKey: ['issue', 'me', 'w1', 'list', {}] })).toBe(
        true,
      );
      expect(predicate({ queryKey: ['issue', 'me', 'w2', 'list', {}] })).toBe(
        false,
      );
    });

    it('refetches the issue and subscription caches on success', async () => {
      seedPaged([makeIssue({ id: 'i1' })]);
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.updateIssue.mockResolvedValue(undefined);

      await runMutation(client, mutation.update('w1', 'i1', 't1'), {
        title: 'Edited',
      });

      expect(invalidate).toHaveBeenCalledWith(
        expect.objectContaining({ queryKey: ['issue'] }),
      );
      expect(invalidate).toHaveBeenCalledWith({
        queryKey: ['issue-subscription', 'i1'],
      });
    });
  });

  describe('updateDependencies', () => {
    beforeEach(() => {
      client.setQueryData(
        query.keys.issue('i1'),
        makeIssue({ id: 'i1', blockedByIssueIds: [] }),
      );
    });

    const issue = () => client.getQueryData<Issue>(query.keys.issue('i1'))!;

    it('patches the single-issue cache optimistically', async () => {
      let resolve!: (value: Issue) => void;
      repo.updateIssueDependencies.mockReturnValue(
        new Promise<Issue>((r) => (resolve = r)),
      );

      const pending = runMutation(
        client,
        mutation.updateDependencies('w1', 'i1'),
        { blockedByIssueIds: ['i2'] },
      );
      await flushAsync();

      expect(issue().blockedByIssueIds).toEqual(['i2']);

      resolve(makeIssue({ id: 'i1' }));
      await pending;
    });

    it('rolls back on failure', async () => {
      const before = issue();
      repo.updateIssueDependencies.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.updateDependencies('w1', 'i1'), {
        blockedByIssueIds: ['i2'],
      });

      expect(issue()).toEqual(before);
    });

    it('refetches the issue caches on settle', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.updateIssueDependencies.mockResolvedValue(makeIssue({ id: 'i1' }));

      await runMutation(client, mutation.updateDependencies('w1', 'i1'), {
        blockedByIssueIds: ['i2'],
      });

      expect(invalidate).toHaveBeenCalledWith(
        expect.objectContaining({ queryKey: ['issue'] }),
      );
    });
  });

  describe('delete', () => {
    let seeded: Issue[];

    beforeEach(() => {
      seeded = [makeIssue({ id: 'i1' }), makeIssue({ id: 'i2' })];
      client.setQueryData(query.keys.teamIssues('t1'), seeded);
    });

    const teamIssues = () =>
      client.getQueryData<Issue[]>(query.keys.teamIssues('t1'))!;

    it('removes the issue optimistically', async () => {
      let resolve!: () => void;
      repo.deleteIssue.mockReturnValue(new Promise<void>((r) => (resolve = r)));

      const pending = runMutation(client, mutation.delete('w1', 't1'), 'i1');
      await flushAsync();

      expect(teamIssues().map((issue) => issue.id)).toEqual(['i2']);

      resolve();
      await pending;
      expect(repo.deleteIssue).toHaveBeenCalledWith('w1', 'i1');
    });

    it('restores the issue when the delete fails', async () => {
      repo.deleteIssue.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.delete('w1', 't1'), 'i1');

      expect(teamIssues()).toEqual(seeded);
    });

    it('refetches the issue caches, but not the deleted issue’s', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.deleteIssue.mockResolvedValue(undefined);

      await runMutation(client, mutation.delete('w1', 't1'), 'i1');

      const predicate = invalidate.mock.calls.at(-1)?.[0]?.predicate as (q: {
        queryKey: readonly unknown[];
      }) => boolean;
      expect(predicate({ queryKey: query.keys.teamIssues('t1') })).toBe(true);
      expect(predicate({ queryKey: query.keys.issue('i1') })).toBe(false);
      expect(predicate({ queryKey: query.keys.subIssues('i1') })).toBe(false);
    });
  });

  describe('reorder', () => {
    let seeded: Issue[];

    beforeEach(() => {
      seeded = [
        makeIssue({ id: 'i1', order: 'a' }),
        makeIssue({ id: 'i2', order: 'm' }),
      ];
      client.setQueryData(query.keys.teamIssues('t1'), seeded);
    });

    const teamIssues = () =>
      client.getQueryData<Issue[]>(query.keys.teamIssues('t1'))!;

    it('carries the issue id in the variables, not the closure', async () => {
      // One injected reorder mutation serves every dragged card, so the id has
      // to travel with the call.
      repo.updateIssue.mockResolvedValue(undefined);

      await runMutation(client, mutation.reorder('w1', 't1'), {
        id: 'i2',
        req: { order: 'zz' },
      });

      expect(repo.updateIssue).toHaveBeenCalledWith('w1', 'i2', {
        order: 'zz',
      });
      expect(teamIssues()[1].order).toBe('zz');
    });

    it('applies a group-field change alongside the new order', async () => {
      repo.updateIssue.mockResolvedValue(undefined);

      await runMutation(client, mutation.reorder('w1', 't1'), {
        id: 'i1',
        req: { order: 'q', statusId: 's2' },
      });

      expect(teamIssues()[0]).toMatchObject({ order: 'q', statusId: 's2' });
    });

    it('rolls back a failed reorder and reconciles the paginated feeds', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.updateIssue.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.reorder('w1', 't1'), {
        id: 'i1',
        req: { order: 'zz' },
      });

      expect(teamIssues()).toEqual(seeded);
      expect(invalidate).toHaveBeenCalledWith(
        expect.objectContaining({ predicate: expect.any(Function) }),
      );
    });
  });
});
