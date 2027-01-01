import { DestroyRef, effect, inject, Service } from '@angular/core';
import { QueryClient } from '@tanstack/angular-query';
import { params } from '@signality/core';
import { IssueMutation } from '@core/mutations/issue-mutation';
import { IssueQuery } from '@core/queries';
import { invalidateSprintProgress } from '@core/queries/sprint-query';
import { Issue } from '@_shared/types';
import { IssueRemoved, IssueSent, RealtimeSocket } from './realtime-socket';

@Service()
export class IssueRealtime {
  private queryClient = inject(QueryClient);
  private issueQuery = inject(IssueQuery);
  private issueMutation = inject(IssueMutation);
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

    this.socket.onOpen((_workspaceId, isReconnect) => {
      if (isReconnect) this.resync();
    });
  }

  private claim(): boolean {
    if (this.refs > 0) return true;

    this.missed = true;
    return false;
  }

  private invalidate() {
    this.queryClient.invalidateQueries({ queryKey: ['issue'] });
  }

  private upsert(sent: IssueSent) {
    const teamKey = this.issueQuery.keys.teamIssues(sent.teamId);

    this.queryClient.setQueryData<Issue[]>(teamKey, (old) => {
      if (!old) return old;
      if (old.some((i) => i.id === sent.id)) {
        return old.map((i) => (i.id === sent.id ? { ...i, ...sent } : i));
      }

      if (sent.parentIssueId !== null) return old;

      return [...old, { ...sent, description: '' }];
    });

    const issueKey = this.issueQuery.keys.issue(sent.id);
    this.queryClient.setQueryData<Issue>(issueKey, (old) =>
      old ? { ...old, ...sent } : old,
    );
    // For the description.
    this.queryClient.invalidateQueries({ queryKey: issueKey, exact: true });

    this.invalidatePaginatedTeamQueries(sent.teamId);
    this.invalidatePaginatedMyQueries(sent.workspaceId);
    this.invalidatePaginatedProjectQueries();
    this.invalidateSprintIssues();
    this.invalidateRelatedIssues();
  }

  private remove(issue: IssueRemoved) {
    const teamKey = this.issueQuery.keys.teamIssues(issue.teamId);

    this.queryClient.setQueryData<Issue[]>(teamKey, (old) =>
      old ? old.filter((i) => i.id !== issue.id) : old,
    );

    // Its open page asks again, and shows that it's gone or, when the issue
    // only moved to another team, shows it there.
    this.queryClient.resetQueries({
      queryKey: this.issueQuery.keys.issue(issue.id),
      exact: true,
    });

    this.invalidatePaginatedTeamQueries(issue.teamId);
    this.invalidatePaginatedMyQueries(issue.workspaceId);
    this.invalidatePaginatedProjectQueries();
    this.invalidateSprintIssues();
    this.invalidateRelatedIssues();
  }

  // Every issue's: the event doesn't say which lists showed the issue, or
  // which it has just left.
  private invalidateRelatedIssues() {
    for (const kind of [
      'sub-issues',
      'blocked-by',
      'blocking',
      'duplicate-of',
      'duplicates',
      'time-spent',
      'report',
      'milestones',
      'roadmap',
    ]) {
      this.queryClient.invalidateQueries({ queryKey: ['issue', kind] });
    }
  }

  // Every sprint: the event doesn't say which one the issue has just left.
  private invalidateSprintIssues() {
    this.queryClient.invalidateQueries({ queryKey: ['issue', 'sprint'] });
    invalidateSprintProgress(this.queryClient);
  }

  // A refetch would put an issue that is still moving back where it was. The
  // move refetches everything itself once it's saved.
  private isMoving(): boolean {
    const { move, schedule } = this.issueMutation.keys;

    return [move, schedule].some(
      (mutationKey) => this.queryClient.isMutating({ mutationKey }) > 0,
    );
  }

  private invalidatePaginatedTeamQueries(teamId: string) {
    if (this.isMoving()) return;

    this.queryClient.invalidateQueries({
      predicate: (query) =>
        query.queryKey[0] === 'issue' &&
        query.queryKey[1] === 'team' &&
        query.queryKey[2] === teamId &&
        (query.queryKey[3] === 'list' || query.queryKey[3] === 'summary'),
    });
  }

  // Every project: the event doesn't say which one the issue has just left.
  private invalidatePaginatedProjectQueries() {
    this.queryClient.invalidateQueries({
      predicate: (query) =>
        query.queryKey[0] === 'issue' &&
        query.queryKey[1] === 'project' &&
        (query.queryKey[3] === 'list' || query.queryKey[3] === 'summary'),
    });
  }

  private invalidatePaginatedMyQueries(workspaceId: string) {
    if (this.isMoving()) return;

    this.queryClient.invalidateQueries({
      predicate: (query) =>
        query.queryKey[0] === 'issue' &&
        query.queryKey[1] === 'me' &&
        query.queryKey[2] === workspaceId &&
        (query.queryKey[3] === 'list' || query.queryKey[3] === 'summary'),
    });
  }
}

export function injectIssueRealtime(): void {
  const issueRealtime = inject(IssueRealtime);
  const routeParams = params<{ workspaceId: string }>();
  const destroyRef = inject(DestroyRef);
  let unsubscribe: (() => void) | null = null;

  effect(() => {
    const workspaceId = routeParams().workspaceId;
    if (!workspaceId) return;

    unsubscribe?.();
    unsubscribe = issueRealtime.subscribe(workspaceId);
  });

  destroyRef.onDestroy(() => unsubscribe?.());
}
