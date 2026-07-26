import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { IssueRealtime } from '@core/realtime/issue-realtime';
import { IssueQuery } from '@core/queries/issue-query';
import { Issue } from '@_shared/types';
import { makeIssue } from '@testing/fixtures';
import { flushAsync } from '@testing/query';
import { stubSession } from '@testing/supabase';
import { installFakeWebSocket, lastSocket } from '@testing/websocket';

describe('IssueRealtime', () => {
  let realtime: IssueRealtime;
  let client: QueryClient;
  let query: IssueQuery;

  beforeEach(() => {
    installFakeWebSocket();
    stubSession();
    realtime = TestBed.inject(IssueRealtime);
    client = TestBed.inject(QueryClient);
    query = TestBed.inject(IssueQuery);
  });

  const teamIssues = () =>
    client.getQueryData<Issue[]>(query.keys.teamIssues('t1'));

  async function subscribe() {
    const release = realtime.subscribe('w1');
    await flushAsync();

    return release;
  }

  describe('gating behind the refcount', () => {
    it('ignores events when no page is displaying issues', async () => {
      // Writing to a cache nothing is reading would leave stale data behind for
      // whichever page mounts next.
      client.setQueryData(query.keys.teamIssues('t1'), []);
      const release = await subscribe();
      release();

      lastSocket().emitMessage({
        type: 'issue:updated',
        data: makeIssue({ id: 'i1', teamId: 't1' }),
      });

      expect(teamIssues()).toEqual([]);
    });

    it('resyncs on the next subscribe after an event was missed', async () => {
      const release = await subscribe();
      release();

      lastSocket().emitMessage({
        type: 'issue:updated',
        data: makeIssue({ teamId: 't1' }),
      });

      const invalidate = vi.spyOn(client, 'invalidateQueries');
      await subscribe();

      expect(invalidate).toHaveBeenCalledWith({ queryKey: ['issue'] });
    });

    it('does not resync when nothing was missed', async () => {
      const release = await subscribe();
      release();

      const invalidate = vi.spyOn(client, 'invalidateQueries');
      await subscribe();

      expect(invalidate).not.toHaveBeenCalledWith({ queryKey: ['issue'] });
    });

    it('stays live while any subscriber remains', async () => {
      client.setQueryData(query.keys.teamIssues('t1'), []);
      const releaseA = await subscribe();
      await subscribe();
      releaseA();

      lastSocket().emitMessage({
        type: 'issue:created',
        data: makeIssue({ id: 'i1', teamId: 't1' }),
      });

      expect(teamIssues()).toHaveLength(1);
    });

    it('ignores a release called twice', async () => {
      const release = await subscribe();
      await subscribe();
      release();
      release();

      client.setQueryData(query.keys.teamIssues('t1'), []);
      lastSocket().emitMessage({
        type: 'issue:created',
        data: makeIssue({ id: 'i1', teamId: 't1' }),
      });

      expect(teamIssues()).toHaveLength(1);
    });
  });

  describe('upsert', () => {
    it('replaces an issue already in the team list', async () => {
      client.setQueryData(query.keys.teamIssues('t1'), [
        makeIssue({ id: 'i1', teamId: 't1', title: 'Old' }),
      ]);
      await subscribe();

      lastSocket().emitMessage({
        type: 'issue:updated',
        data: makeIssue({ id: 'i1', teamId: 't1', title: 'New' }),
      });

      expect(teamIssues()).toHaveLength(1);
      expect(teamIssues()![0].title).toBe('New');
    });

    it('appends a newly created top-level issue', async () => {
      client.setQueryData(query.keys.teamIssues('t1'), []);
      await subscribe();

      lastSocket().emitMessage({
        type: 'issue:created',
        data: makeIssue({ id: 'i1', teamId: 't1' }),
      });

      expect(teamIssues()!.map((issue) => issue.id)).toEqual(['i1']);
    });

    it('does not append a sub-issue to the flat team list', async () => {
      // Sub-issues render nested under their parent, not as top-level rows.
      client.setQueryData(query.keys.teamIssues('t1'), []);
      await subscribe();

      lastSocket().emitMessage({
        type: 'issue:created',
        data: makeIssue({ id: 'i2', teamId: 't1', parentIssueId: 'i1' }),
      });

      expect(teamIssues()).toEqual([]);
    });

    it('refreshes an already-cached detail view but does not create one', async () => {
      const issue = makeIssue({ id: 'i1', teamId: 't1', title: 'New' });
      client.setQueryData(
        query.keys.issue('i1'),
        makeIssue({ id: 'i1', title: 'Old' }),
      );
      await subscribe();

      lastSocket().emitMessage({ type: 'issue:updated', data: issue });
      expect(client.getQueryData<Issue>(query.keys.issue('i1'))!.title).toBe(
        'New',
      );

      lastSocket().emitMessage({
        type: 'issue:updated',
        data: makeIssue({ id: 'i9', teamId: 't1' }),
      });
      expect(client.getQueryData(query.keys.issue('i9'))).toBeUndefined();
    });

    it('leaves an unpopulated team list alone', async () => {
      await subscribe();

      lastSocket().emitMessage({
        type: 'issue:created',
        data: makeIssue({ teamId: 't1' }),
      });

      expect(teamIssues()).toBeUndefined();
    });

    it('refreshes only the paginated feeds of the affected team and user', async () => {
      await subscribe();
      const invalidate = vi.spyOn(client, 'invalidateQueries');

      lastSocket().emitMessage({
        type: 'issue:updated',
        data: makeIssue({ id: 'i1', teamId: 't1', workspaceId: 'w1' }),
      });

      const predicates = invalidate.mock.calls
        .map((call) => call[0]?.predicate)
        .filter(Boolean) as ((q: {
        queryKey: readonly unknown[];
      }) => boolean)[];
      const matchesAny = (queryKey: readonly unknown[]) =>
        predicates.some((predicate) => predicate({ queryKey }));

      expect(matchesAny(['issue', 'team', 't1', 'list', {}])).toBe(true);
      expect(matchesAny(['issue', 'team', 't1', 'summary', {}])).toBe(true);
      expect(matchesAny(['issue', 'me', 'w1', 'list', {}])).toBe(true);
      expect(matchesAny(['issue', 'team', 't2', 'list', {}])).toBe(false);
      expect(matchesAny(['issue', 'me', 'w2', 'list', {}])).toBe(false);
      expect(matchesAny(query.keys.issue('i1'))).toBe(false);
    });
  });

  describe('remove', () => {
    it('drops the deleted issue from the team list', async () => {
      client.setQueryData(query.keys.teamIssues('t1'), [
        makeIssue({ id: 'i1', teamId: 't1' }),
        makeIssue({ id: 'i2', teamId: 't1' }),
      ]);
      await subscribe();

      lastSocket().emitMessage({
        type: 'issue:deleted',
        data: makeIssue({ id: 'i1', teamId: 't1' }),
      });

      expect(teamIssues()!.map((issue) => issue.id)).toEqual(['i2']);
    });

    it('leaves an unpopulated team list alone', async () => {
      await subscribe();

      lastSocket().emitMessage({
        type: 'issue:deleted',
        data: makeIssue({ teamId: 't1' }),
      });

      expect(teamIssues()).toBeUndefined();
    });
  });

  describe('resync', () => {
    it('invalidates the whole issue tree when subscribed', async () => {
      await subscribe();
      const invalidate = vi.spyOn(client, 'invalidateQueries');

      realtime.resync();

      expect(invalidate).toHaveBeenCalledWith({ queryKey: ['issue'] });
    });

    it('defers to the next subscribe when nothing is listening', async () => {
      const release = await subscribe();
      release();
      const invalidate = vi.spyOn(client, 'invalidateQueries');

      realtime.resync();
      expect(invalidate).not.toHaveBeenCalled();

      await subscribe();
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ['issue'] });
    });
  });

  it('ignores event types it does not own', async () => {
    client.setQueryData(query.keys.teamIssues('t1'), []);
    await subscribe();

    lastSocket().emitMessage({ type: 'notification', data: { id: 'n1' } });

    expect(teamIssues()).toEqual([]);
  });
});
