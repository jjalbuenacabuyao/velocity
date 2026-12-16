import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { IssueRealtime } from '@core/realtime/issue-realtime';
import { SprintRealtime } from '@core/realtime/sprint-realtime';
import { SprintQuery } from '@core/queries/sprint-query';
import { Sprint } from '@_shared/types';
import { makeSprint } from '@testing/fixtures';
import { flushAsync } from '@testing/query';
import { stubSession } from '@testing/supabase';
import { installFakeWebSocket, lastSocket } from '@testing/websocket';

describe('SprintRealtime', () => {
  let realtime: SprintRealtime;
  let client: QueryClient;
  let query: SprintQuery;

  beforeEach(() => {
    installFakeWebSocket();
    stubSession();
    realtime = TestBed.inject(SprintRealtime);
    client = TestBed.inject(QueryClient);
    query = TestBed.inject(SprintQuery);
  });

  const teamSprints = () =>
    client.getQueryData<Sprint[]>(query.keys.teamSprints('w1', 't1'));

  async function subscribe() {
    const release = realtime.subscribe('w1');
    await flushAsync();

    return release;
  }

  describe('gating behind the refcount', () => {
    it('ignores events when no page is displaying sprints', async () => {
      client.setQueryData(query.keys.teamSprints('w1', 't1'), []);
      const release = await subscribe();
      release();

      lastSocket().emitMessage({
        type: 'sprint:upserted',
        data: makeSprint({ id: 'sp1', teamId: 't1' }),
      });

      expect(teamSprints()).toEqual([]);
    });

    it('resyncs on the next subscribe after an event was missed', async () => {
      const release = await subscribe();
      release();

      lastSocket().emitMessage({
        type: 'sprint:upserted',
        data: makeSprint({ teamId: 't1' }),
      });

      const invalidate = vi.spyOn(client, 'invalidateQueries');
      await subscribe();

      expect(invalidate).toHaveBeenCalled();
    });

    it('stays live while any subscriber remains', async () => {
      client.setQueryData(query.keys.teamSprints('w1', 't1'), []);
      const releaseA = await subscribe();
      await subscribe();
      releaseA();

      lastSocket().emitMessage({
        type: 'sprint:upserted',
        data: makeSprint({ id: 'sp1', teamId: 't1' }),
      });

      expect(teamSprints()).toHaveLength(1);
    });
  });

  describe('upsert', () => {
    it('appends a sprint that is not yet cached', async () => {
      client.setQueryData(query.keys.teamSprints('w1', 't1'), []);
      await subscribe();

      lastSocket().emitMessage({
        type: 'sprint:upserted',
        data: makeSprint({ id: 'sp1', teamId: 't1' }),
      });

      expect(teamSprints()!.map((sprint) => sprint.id)).toEqual(['sp1']);
    });

    it('replaces a sprint already in the list', async () => {
      client.setQueryData(query.keys.teamSprints('w1', 't1'), [
        makeSprint({ id: 'sp1', teamId: 't1', title: 'Old' }),
      ]);
      await subscribe();

      lastSocket().emitMessage({
        type: 'sprint:upserted',
        data: makeSprint({ id: 'sp1', teamId: 't1', title: 'New' }),
      });

      expect(teamSprints()).toHaveLength(1);
      expect(teamSprints()![0].title).toBe('New');
    });

    it('routes the sprint to its own team list', async () => {
      client.setQueryData(query.keys.teamSprints('w1', 't1'), []);
      client.setQueryData(query.keys.teamSprints('w1', 't2'), []);
      await subscribe();

      lastSocket().emitMessage({
        type: 'sprint:upserted',
        data: makeSprint({ id: 'sp1', teamId: 't2' }),
      });

      expect(teamSprints()).toEqual([]);
      expect(
        client.getQueryData<Sprint[]>(query.keys.teamSprints('w1', 't2')),
      ).toHaveLength(1);
    });

    it('leaves an unpopulated list alone', async () => {
      await subscribe();

      lastSocket().emitMessage({
        type: 'sprint:upserted',
        data: makeSprint({ teamId: 't1' }),
      });

      expect(teamSprints()).toBeUndefined();
    });
  });

  describe('remove', () => {
    it('drops the removed sprint', async () => {
      client.setQueryData(query.keys.teamSprints('w1', 't1'), [
        makeSprint({ id: 'sp1', teamId: 't1' }),
        makeSprint({ id: 'sp2', teamId: 't1' }),
      ]);
      await subscribe();

      lastSocket().emitMessage({
        type: 'sprint:removed',
        data: { id: 'sp1', teamId: 't1' },
      });

      expect(teamSprints()!.map((sprint) => sprint.id)).toEqual(['sp2']);
    });

    it('asks the issue stream to resync, since issues were orphaned', async () => {
      // Deleting a sprint clears its issues' sprintId server-side, so the issue
      // caches are stale too.
      const resync = vi.spyOn(TestBed.inject(IssueRealtime), 'resync');
      client.setQueryData(query.keys.teamSprints('w1', 't1'), []);
      await subscribe();

      lastSocket().emitMessage({
        type: 'sprint:removed',
        data: { id: 'sp1', teamId: 't1' },
      });

      expect(resync).toHaveBeenCalled();
    });
  });

  describe('reconnect', () => {
    it('invalidates every sprint list of the workspace', async () => {
      await subscribe();
      const invalidate = vi.spyOn(client, 'invalidateQueries');

      lastSocket().emitOpen();

      const predicate = invalidate.mock.calls.at(-1)?.[0]?.predicate as (q: {
        queryKey: readonly unknown[];
      }) => boolean;
      expect(predicate({ queryKey: query.keys.teamSprints('w1', 't1') })).toBe(
        true,
      );
      expect(predicate({ queryKey: query.keys.teamSprints('w1', 't2') })).toBe(
        true,
      );
      expect(predicate({ queryKey: query.keys.teamSprints('w2', 't1') })).toBe(
        false,
      );
      expect(predicate({ queryKey: ['workspaces', 'w1', 'statuses'] })).toBe(
        false,
      );
    });

    it('does not match the progress variant, whose key ends differently', async () => {
      await subscribe();
      const invalidate = vi.spyOn(client, 'invalidateQueries');

      lastSocket().emitOpen();

      const predicate = invalidate.mock.calls.at(-1)?.[0]?.predicate as (q: {
        queryKey: readonly unknown[];
      }) => boolean;
      expect(
        predicate({ queryKey: query.keys.teamSprintsWithProgress('w1', 't1') }),
      ).toBe(false);
    });
  });

  it('ignores event types it does not own', async () => {
    client.setQueryData(query.keys.teamSprints('w1', 't1'), []);
    await subscribe();

    lastSocket().emitMessage({ type: 'issue:updated', data: { id: 'i1' } });

    expect(teamSprints()).toEqual([]);
  });
});
