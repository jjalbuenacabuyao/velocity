import { DestroyRef, effect, inject, Service } from '@angular/core';
import { QueryClient } from '@tanstack/angular-query';
import { params } from '@signality/core';
import { SprintQuery } from '@core/queries';
import { invalidateReports } from '@core/queries/report-query';
import { Sprint } from '@_shared/types';
import { IssueRealtime } from './issue-realtime';
import { RealtimeSocket } from './realtime-socket';

@Service()
export class SprintRealtime {
  private queryClient = inject(QueryClient);
  private sprintQuery = inject(SprintQuery);
  private socket = inject(RealtimeSocket);
  private issueRealtime = inject(IssueRealtime);

  private refs = 0;
  private missed = false;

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

    this.socket.onOpen((workspaceId, isReconnect) => {
      if (!isReconnect || !this.claim()) return;

      this.invalidate(workspaceId);
    });
  }

  private claim(): boolean {
    if (this.refs > 0) return true;

    this.missed = true;
    return false;
  }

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
    invalidateReports(this.queryClient);

    const key = this.sprintQuery.keys.teamSprints(workspaceId, sprint.teamId);
    const known = this.queryClient.getQueryData<Sprint[]>(key);

    this.queryClient.setQueryData<Sprint[]>(key, (old) => {
      if (!old) return old;
      if (old.some((s) => s.id === sprint.id)) {
        return old.map((s) => (s.id === sprint.id ? sprint : s));
      }
      return [...old, sprint];
    });

    if (known && !known.some((s) => s.id === sprint.id)) {
      // This tab may have deleted it since the message was sent.
      this.queryClient.invalidateQueries({ queryKey: key, exact: true });
      // It may have been someone's draft, whose issues were listed as such.
      this.issueRealtime.resync();
    }
  }

  private remove(workspaceId: string, removed: { id: string; teamId: string }) {
    const key = this.sprintQuery.keys.teamSprints(workspaceId, removed.teamId);

    this.queryClient.setQueryData<Sprint[]>(key, (old) =>
      old ? old.filter((s) => s.id !== removed.id) : old,
    );

    this.issueRealtime.resync();
  }
}

export function injectSprintRealtime(): void {
  const sprintRealtime = inject(SprintRealtime);
  const routeParams = params<{ workspaceId: string }>();
  const destroyRef = inject(DestroyRef);
  let unsubscribe: (() => void) | null = null;

  effect(() => {
    const workspaceId = routeParams().workspaceId;
    if (!workspaceId) return;

    unsubscribe?.();
    unsubscribe = sprintRealtime.subscribe(workspaceId);
  });

  destroyRef.onDestroy(() => unsubscribe?.());
}
