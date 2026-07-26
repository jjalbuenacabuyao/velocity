import { DestroyRef, effect, inject, Service } from '@angular/core';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { params } from '@signality/core';
import { IssueQuery } from '@core/queries';
import { Issue } from '@_shared/types';
import { RealtimeSocket } from './realtime-socket';

@Service()
export class IssueRealtime {
  private queryClient = inject(QueryClient);
  private issueQuery = inject(IssueQuery);
  private socket = inject(RealtimeSocket);

  private refs = 0;
  private missed = false;

  private readonly listening = this.listen();

  subscribe(workspaceId: string): () => void {
    this.refs += 1;
    const release = this.socket.acquire(workspaceId);

    if (this.refs === 1 && this.missed) {
      this.missed = false;
      this.invalidate();
    }

    let unsubscribed = false;
    return () => {
      if (unsubscribed) return;
      unsubscribed = true;

      release();
      this.refs = Math.max(0, this.refs - 1);
    };
  }

  resync() {
    if (!this.claim()) return;

    this.invalidate();
  }

  private listen() {
    this.socket.subscribe((event) => {
      switch (event.type) {
        case 'issue:created':
        case 'issue:updated':
          if (this.claim()) this.upsert(event.data);
          break;
        case 'issue:deleted':
          if (this.claim()) this.remove(event.data);
          break;
      }
    });

    // Resync anything that changed while the socket was down.
    this.socket.onOpen(() => this.resync());
  }

  // Apply-or-defer: records the miss when nobody is listening.
  private claim(): boolean {
    if (this.refs > 0) return true;

    this.missed = true;
    return false;
  }

  private invalidate() {
    this.queryClient.invalidateQueries({ queryKey: ['issue'] });
  }

  private upsert(issue: Issue) {
    const teamKey = this.issueQuery.keys.teamIssues(issue.teamId);

    // Only touch caches that already exist; don't populate teams we aren't
    // viewing.
    this.queryClient.setQueryData<Issue[]>(teamKey, (old) => {
      if (!old) return old;
      if (old.some((i) => i.id === issue.id)) {
        return old.map((i) => (i.id === issue.id ? issue : i));
      }

      if (issue.parentIssueId !== null) return old;

      return [...old, issue];
    });

    this.queryClient.setQueryData<Issue>(
      this.issueQuery.keys.issue(issue.id),
      (old) => (old ? issue : old),
    );

    this.invalidatePaginatedTeamQueries(issue.teamId);
    this.invalidatePaginatedMyQueries(issue.workspaceId);
  }

  private remove(issue: Issue) {
    const teamKey = this.issueQuery.keys.teamIssues(issue.teamId);

    this.queryClient.setQueryData<Issue[]>(teamKey, (old) =>
      old ? old.filter((i) => i.id !== issue.id) : old,
    );

    this.invalidatePaginatedTeamQueries(issue.teamId);
    this.invalidatePaginatedMyQueries(issue.workspaceId);
  }

  // The paginated list/summary caches (issue-query.ts teamIssuesPage/Summary)
  // can't be patched in place like the flat array above — an incoming event
  // may change which page/group/count a row belongs to. Invalidate just the
  // 'list'/'summary' sub-keys for this team (queryKey[3]) so mounted paginated
  // views refetch, without also invalidating the flat ['issue','team',teamId]
  // key this function already patched directly above.
  private invalidatePaginatedTeamQueries(teamId: string) {
    this.queryClient.invalidateQueries({
      predicate: (query) =>
        query.queryKey[0] === 'issue' &&
        query.queryKey[1] === 'team' &&
        query.queryKey[2] === teamId &&
        (query.queryKey[3] === 'list' || query.queryKey[3] === 'summary'),
    });
  }

  // Same idea as invalidatePaginatedTeamQueries, for the My Issues paginated
  // caches (issue-query.ts myIssuesPage/Summary).
  private invalidatePaginatedMyQueries(workspaceId: string) {
    this.queryClient.invalidateQueries({
      predicate: (query) =>
        query.queryKey[0] === 'issue' &&
        query.queryKey[1] === 'me' &&
        query.queryKey[2] === workspaceId &&
        (query.queryKey[3] === 'list' || query.queryKey[3] === 'summary'),
    });
  }

}

// Subscribes the calling page to issue events for as long as it is mounted.
export function injectIssueRealtime(): void {
  const issueRealtime = inject(IssueRealtime);
  const routeParams = params<{ workspaceId: string }>();
  const destroyRef = inject(DestroyRef);
  let unsubscribe: (() => void) | null = null;

  // The workspace id starts undefined, and changes in place when the workspace
  // is switched under a reused component, so re-subscribe rather than read once.
  effect(() => {
    const workspaceId = routeParams().workspaceId;
    if (!workspaceId) return;

    unsubscribe?.();
    unsubscribe = issueRealtime.subscribe(workspaceId);
  });

  destroyRef.onDestroy(() => unsubscribe?.());
}
