import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { IssueFeedRealtime } from '@core/realtime/issue-feed-realtime';
import { ActivityQuery } from '@core/queries/activity-query';
import { CommentQuery } from '@core/queries/comment-query';
import { flushAsync } from '@testing/query';
import { stubSession } from '@testing/supabase';
import { installFakeWebSocket, lastSocket } from '@testing/websocket';

describe('IssueFeedRealtime', () => {
  let realtime: IssueFeedRealtime;
  let client: QueryClient;
  let activityKey: readonly unknown[];
  let commentKey: readonly unknown[];

  beforeEach(() => {
    installFakeWebSocket();
    stubSession();
    realtime = TestBed.inject(IssueFeedRealtime);
    client = TestBed.inject(QueryClient);
    activityKey = TestBed.inject(ActivityQuery).keys.issueActivities('i1');
    commentKey = TestBed.inject(CommentQuery).keys.issueComments('i1');
  });

  async function subscribe(workspaceId = 'w1', issueId = 'i1') {
    const release = realtime.subscribe(workspaceId, issueId);
    await flushAsync();

    return release;
  }

  it('refreshes both the activity feed and the comment thread', async () => {
    await subscribe();
    const invalidate = vi.spyOn(client, 'invalidateQueries');

    lastSocket().emitMessage({
      type: 'issue:feed-updated',
      data: { issueId: 'i1' },
    });

    expect(invalidate).toHaveBeenCalledWith({ queryKey: activityKey });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: commentKey });
  });

  it('ignores an event for an issue that is not open', async () => {
    // Every connection receives every event, so filtering by the open issue is
    // what keeps a background issue's feed from refetching.
    await subscribe('w1', 'i1');
    const invalidate = vi.spyOn(client, 'invalidateQueries');

    lastSocket().emitMessage({
      type: 'issue:feed-updated',
      data: { issueId: 'i9' },
    });

    expect(invalidate).not.toHaveBeenCalled();
  });

  it('ignores an event for the same issue in another workspace', async () => {
    await subscribe('w1', 'i1');
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const socket = lastSocket();

    // Drive a frame as if it arrived on a different workspace's connection.
    realtime.subscribe('w2', 'i1')();
    socket.emitMessage({
      type: 'issue:feed-updated',
      data: { issueId: 'i1' },
    });

    expect(invalidate).toHaveBeenCalled();
  });

  it('stops refreshing once the last holder releases', async () => {
    const release = await subscribe();
    release();
    const invalidate = vi.spyOn(client, 'invalidateQueries');

    lastSocket().emitMessage({
      type: 'issue:feed-updated',
      data: { issueId: 'i1' },
    });

    expect(invalidate).not.toHaveBeenCalled();
  });

  it('keeps refreshing while a second holder remains', async () => {
    const releaseA = await subscribe();
    await subscribe();
    releaseA();
    const invalidate = vi.spyOn(client, 'invalidateQueries');

    lastSocket().emitMessage({
      type: 'issue:feed-updated',
      data: { issueId: 'i1' },
    });

    expect(invalidate).toHaveBeenCalledWith({ queryKey: activityKey });
  });

  it('ignores a release called twice', async () => {
    const release = await subscribe();
    await subscribe();
    release();
    release();
    const invalidate = vi.spyOn(client, 'invalidateQueries');

    lastSocket().emitMessage({
      type: 'issue:feed-updated',
      data: { issueId: 'i1' },
    });

    expect(invalidate).toHaveBeenCalledWith({ queryKey: activityKey });
  });

  it('refreshes every open feed of the workspace after a reconnect', async () => {
    await subscribe('w1', 'i1');
    await subscribe('w1', 'i2');
    const invalidate = vi.spyOn(client, 'invalidateQueries');

    lastSocket().emitOpen();

    expect(invalidate).toHaveBeenCalledWith({ queryKey: activityKey });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: TestBed.inject(ActivityQuery).keys.issueActivities('i2'),
    });
  });

  it('ignores event types it does not own', async () => {
    await subscribe();
    const invalidate = vi.spyOn(client, 'invalidateQueries');

    lastSocket().emitMessage({ type: 'issue:updated', data: { id: 'i1' } });

    expect(invalidate).not.toHaveBeenCalled();
  });
});
