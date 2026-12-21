import { DestroyRef, effect, inject, Service } from '@angular/core';
import { params } from '@signality/core';
import { QueryClient } from '@tanstack/angular-query';
import { ActivityQuery, AttachmentQuery, CommentQuery } from '@core/queries';
import { Thread } from '@_shared/types';
import { RealtimeEvent, RealtimeSocket } from './realtime-socket';

type ActiveFeed = {
  workspaceId: string;
  thread: Thread;
  refs: number;
};

/** The history, comments and files of whichever issues and sprints are open. */
@Service()
export class FeedRealtime {
  private queryClient = inject(QueryClient);
  private activityQuery = inject(ActivityQuery);
  private commentQuery = inject(CommentQuery);
  private attachmentQuery = inject(AttachmentQuery);
  private socket = inject(RealtimeSocket);

  private activeFeeds = new Map<string, ActiveFeed>();

  private readonly listening = this.listen();

  subscribe(workspaceId: string, thread: Thread): () => void {
    const key = this.key(workspaceId, thread);
    const active = this.activeFeeds.get(key);
    if (active) {
      active.refs += 1;
    } else {
      this.activeFeeds.set(key, { workspaceId, thread, refs: 1 });
    }

    const releaseSocket = this.socket.acquire(workspaceId);
    let released = false;

    return () => {
      if (released) return;
      released = true;

      releaseSocket();
      const current = this.activeFeeds.get(key);
      if (!current || current.refs <= 1) {
        this.activeFeeds.delete(key);
      } else {
        current.refs -= 1;
      }
    };
  }

  private listen() {
    this.socket.subscribe((event, workspaceId) => {
      const thread = changedThread(event);
      if (!thread) return;

      const active = this.activeFeeds.get(this.key(workspaceId, thread));
      if (active) this.invalidate(active.thread);
    });

    this.socket.onOpen((workspaceId, isReconnect) => {
      if (!isReconnect) return;

      for (const active of this.activeFeeds.values()) {
        if (active.workspaceId === workspaceId) {
          this.invalidate(active.thread);
        }
      }
    });
  }

  private invalidate(thread: Thread) {
    this.queryClient.invalidateQueries({
      queryKey: this.activityQuery.keys.activities(thread),
    });
    this.queryClient.invalidateQueries({
      queryKey: this.commentQuery.keys.comments(thread),
    });
    this.queryClient.invalidateQueries({
      queryKey: this.attachmentQuery.keys.attachments(thread),
    });
  }

  private key(workspaceId: string, { type, id }: Thread) {
    return `${workspaceId}:${type}:${id}`;
  }
}

function changedThread(event: RealtimeEvent): Thread | undefined {
  switch (event.type) {
    case 'issue:feed-updated':
      return { type: 'issue', id: event.data.issueId };
    case 'sprint:feed-updated':
      return { type: 'sprint', id: event.data.sprintId };
    default:
      return undefined;
  }
}

export function injectFeedRealtime(thread: () => Thread | undefined): void {
  const realtime = inject(FeedRealtime);
  const routeParams = params<{ workspaceId: string }>();
  const destroyRef = inject(DestroyRef);
  let unsubscribe: (() => void) | null = null;

  effect(() => {
    const { workspaceId } = routeParams();
    const current = thread();
    unsubscribe?.();
    unsubscribe = null;

    if (workspaceId && current) {
      unsubscribe = realtime.subscribe(workspaceId, current);
    }
  });

  destroyRef.onDestroy(() => unsubscribe?.());
}
