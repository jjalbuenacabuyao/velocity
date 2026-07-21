import { DestroyRef, effect, inject, Service } from '@angular/core';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { params } from '@signality/core';
import { SprintQuery } from '@core/queries';
import { Sprint } from '@_shared/types';
import { IssueRealtime } from './issue-realtime';
import { RealtimeSocket } from './realtime-socket';

// Sprint events only matter to pages that display sprints, so cache writes are
// gated behind a refcount, the same way IssueRealtime works.
@Service()
export class SprintRealtime {
  private queryClient = inject(QueryClient);
  private sprintQuery = inject(SprintQuery);
  private socket = inject(RealtimeSocket);
  private issueRealtime = inject(IssueRealtime);

  private refs = 0;
  // Set when an event arrives with nobody listening, so the next subscriber
  // resyncs instead of reading a cache that has silently drifted.
  private missed = false;

  // Registered for the lifetime of the service rather than per subscriber: a
  // reconnect that happens while no page is subscribed still has to record the
  // miss, which a torn-down handler could not do.
  private readonly listening = this.listen();

  subscribe(workspaceId: string): () => void {
    this.refs += 1;
    const release = this.socket.acquire(workspaceId);

    if (this.refs === 1 && this.missed) {
      this.missed = false;
      this.invalidate(workspaceId);
    }

    let unsubscribed = false;
    return () => {
      if (unsubscribed) return;
      unsubscribed = true;

      release();
      this.refs = Math.max(0, this.refs - 1);
    };
  }

  private listen() {
    this.socket.subscribe((event, workspaceId) => {
      switch (event.type) {
        case 'sprint:upserted':
          if (this.claim()) this.upsert(workspaceId, event.data);
          break;
        case 'sprint:removed':
          if (this.claim()) this.remove(workspaceId, event.data);
          break;
      }
    });

    // Resync anything that changed while the socket was down.
    this.socket.onOpen((workspaceId) => {
      if (!this.claim()) return;

      this.invalidate(workspaceId);
    });
  }

  // Apply-or-defer: records the miss when nobody is listening.
  private claim(): boolean {
    if (this.refs > 0) return true;

    this.missed = true;
    return false;
  }

  // Every team's sprint cache for this workspace.
  private invalidate(workspaceId: string) {
    this.queryClient.invalidateQueries({
      predicate: (query) => {
        const key = query.queryKey;
        return (
          key[0] === 'workspaces' &&
          key[1] === workspaceId &&
          key[key.length - 1] === 'sprints'
        );
      },
    });
  }

  private upsert(workspaceId: string, sprint: Sprint) {
    const key = this.sprintQuery.keys.teamSprints(workspaceId, sprint.teamId);

    // Only touch a cache that already exists; don't populate the sprint list
    // for a team we aren't viewing.
    this.queryClient.setQueryData<Sprint[]>(key, (old) => {
      if (!old) return old;
      if (old.some((s) => s.id === sprint.id)) {
        return old.map((s) => (s.id === sprint.id ? sprint : s));
      }
      return [...old, sprint];
    });
  }

  private remove(workspaceId: string, removed: { id: string; teamId: string }) {
    const key = this.sprintQuery.keys.teamSprints(workspaceId, removed.teamId);

    this.queryClient.setQueryData<Sprint[]>(key, (old) =>
      old ? old.filter((s) => s.id !== removed.id) : old,
    );

    // A deleted sprint nulls its issues' sprintId server-side (see
    // SprintMutation.delete); resync so those issues fall back to "No sprint".
    // Routed through IssueRealtime so it respects issue gating rather than
    // invalidating a cache no mounted page is reading.
    this.issueRealtime.resync();
  }
}

// Subscribes the calling page to sprint events for as long as it is mounted.
export function injectSprintRealtime(): void {
  const sprintRealtime = inject(SprintRealtime);
  const routeParams = params<{ workspaceId: string }>();
  const destroyRef = inject(DestroyRef);
  let unsubscribe: (() => void) | null = null;

  // The workspace id starts undefined, and changes in place when the workspace
  // is switched under a reused component, so re-subscribe rather than read once.
  effect(() => {
    const workspaceId = routeParams().workspaceId;
    if (!workspaceId) return;

    unsubscribe?.();
    unsubscribe = sprintRealtime.subscribe(workspaceId);
  });

  destroyRef.onDestroy(() => unsubscribe?.());
}
