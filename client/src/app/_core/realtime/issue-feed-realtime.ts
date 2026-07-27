import { DestroyRef, effect, inject, Service } from '@angular/core';
import { params } from '@signality/core';
import { QueryClient } from '@tanstack/angular-query-experimental';
import {
  ActivityQuery,
  CommentQuery,
  IssueAttachmentQuery,
} from '@core/queries';
import { RealtimeSocket } from './realtime-socket';

type ActiveFeed = {
  workspaceId: string;
  issueId: string;
  refs: number;
};

@Service()
export class IssueFeedRealtime {
  private queryClient = inject(QueryClient);
  private activityQuery = inject(ActivityQuery);
  private commentQuery = inject(CommentQuery);
  private issueAttachmentQuery = inject(IssueAttachmentQuery);
  private socket = inject(RealtimeSocket);

  private activeFeeds = new Map<string, ActiveFeed>();

  private readonly listening = this.listen();

  subscribe(workspaceId: string, issueId: string): () => void {
    const key = this.key(workspaceId, issueId);
    const active = this.activeFeeds.get(key);
    if (active) {
      active.refs += 1;
    } else {
      this.activeFeeds.set(key, { workspaceId, issueId, refs: 1 });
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
      if (event.type !== 'issue:feed-updated') return;

      const active = this.activeFeeds.get(
        this.key(workspaceId, event.data.issueId),
      );
      if (active) this.invalidate(active.issueId);
    });

    // Refetch active feeds after reconnecting so changes missed while offline are reconciled with the server.
    this.socket.onOpen((workspaceId) => {
      for (const active of this.activeFeeds.values()) {
        if (active.workspaceId === workspaceId) {
          this.invalidate(active.issueId);
        }
      }
    });
  }

  private invalidate(issueId: string) {
    this.queryClient.invalidateQueries({
      queryKey: this.activityQuery.keys.issueActivities(issueId),
    });
    this.queryClient.invalidateQueries({
      queryKey: this.commentQuery.keys.issueComments(issueId),
    });
    this.queryClient.invalidateQueries({
      queryKey: this.issueAttachmentQuery.keys.issueAttachments(issueId),
    });
  }

  private key(workspaceId: string, issueId: string) {
    return `${workspaceId}:${issueId}`;
  }
}

export function injectIssueFeedRealtime(): void {
  const realtime = inject(IssueFeedRealtime);
  const routeParams = params<{ workspaceId: string; issueId: string }>();
  const destroyRef = inject(DestroyRef);
  let unsubscribe: (() => void) | null = null;

  effect(() => {
    const { workspaceId, issueId } = routeParams();
    unsubscribe?.();
    unsubscribe = null;

    if (workspaceId && issueId) {
      unsubscribe = realtime.subscribe(workspaceId, issueId);
    }
  });

  destroyRef.onDestroy(() => unsubscribe?.());
}
