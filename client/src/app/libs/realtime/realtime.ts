import { inject, Service } from '@angular/core';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { supabase } from '../auth';
import { IssueQuery, NotificationQuery, SprintQuery } from '../queries';
import { Issue, Notification, NotificationsResponse, Sprint } from '../types';

type RealtimeEvent =
  | { type: 'notification'; data: Notification }
  | { type: 'issue:created'; data: Issue }
  | { type: 'issue:updated'; data: Issue }
  | { type: 'issue:deleted'; data: Issue }
  | { type: 'sprint:upserted'; data: Sprint }
  | { type: 'sprint:removed'; data: { id: string; teamId: string } };

const MAX_RECONNECT_DELAY = 30_000;

// Opens a single WebSocket per workspace and routes pushed events into the
// TanStack Query cache, so the notification popover and team-issues views
// update live without refetching. Replaces the former SSE notification stream.
@Service()
export class Realtime {
  private queryClient = inject(QueryClient);
  private notificationQuery = inject(NotificationQuery);
  private issueQuery = inject(IssueQuery);
  private sprintQuery = inject(SprintQuery);

  private socket: WebSocket | null = null;
  private connectedWorkspaceId: string | null = null;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private closedByClient = false;

  async connect(workspaceId: string) {
    if (this.connectedWorkspaceId === workspaceId) return;

    this.disconnect();
    this.connectedWorkspaceId = workspaceId;
    this.closedByClient = false;

    await this.open(workspaceId);
  }

  disconnect() {
    this.closedByClient = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.socket?.close();
    this.socket = null;
    this.connectedWorkspaceId = null;
    this.reconnectAttempts = 0;
  }

  private async open(workspaceId: string) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;

    // Bail if the workspace changed (or we disconnected) while awaiting the
    // session token.
    if (this.closedByClient || this.connectedWorkspaceId !== workspaceId) return;

    // WebSocket can't set an Authorization header, so the token travels as a
    // query param; the server accepts either for this route.
    const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
    const url = `${scheme}://${location.host}/api/workspaces/${workspaceId}/ws?token=${encodeURIComponent(token)}`;
    const socket = new WebSocket(url);
    this.socket = socket;

    socket.addEventListener('open', () => {
      this.reconnectAttempts = 0;
      // Resync anything that changed while we were disconnected.
      this.queryClient.invalidateQueries({ queryKey: ['issue'] });
      this.queryClient.invalidateQueries({
        queryKey: this.notificationQuery.keys.list(workspaceId),
      });
      this.queryClient.invalidateQueries({
        // Every team's sprint cache for this workspace.
        predicate: (query) => {
          const key = query.queryKey;
          return (
            key[0] === 'workspaces' &&
            key[1] === workspaceId &&
            key[key.length - 1] === 'sprints'
          );
        },
      });
    });

    socket.addEventListener('message', (event: MessageEvent<string>) => {
      this.handleMessage(workspaceId, event.data);
    });

    socket.addEventListener('close', () => {
      if (this.socket === socket) this.socket = null;
      this.scheduleReconnect(workspaceId);
    });
  }

  private scheduleReconnect(workspaceId: string) {
    if (this.closedByClient || this.connectedWorkspaceId !== workspaceId) return;

    const delay = Math.min(
      1000 * 2 ** this.reconnectAttempts,
      MAX_RECONNECT_DELAY,
    );
    this.reconnectAttempts += 1;

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.connectedWorkspaceId === workspaceId) this.open(workspaceId);
    }, delay);
  }

  private handleMessage(workspaceId: string, raw: string) {
    let event: RealtimeEvent;
    try {
      event = JSON.parse(raw) as RealtimeEvent;
    } catch {
      return;
    }

    switch (event.type) {
      case 'notification':
        this.prependNotification(workspaceId, event.data);
        break;
      case 'issue:created':
        this.upsertIssue(event.data);
        break;
      case 'issue:updated':
        this.upsertIssue(event.data);
        break;
      case 'issue:deleted':
        this.removeIssue(event.data);
        break;
      case 'sprint:upserted':
        this.upsertSprint(workspaceId, event.data);
        break;
      case 'sprint:removed':
        this.removeSprint(workspaceId, event.data);
        break;
    }
  }

  private prependNotification(workspaceId: string, notification: Notification) {
    const queryKey = this.notificationQuery.keys.list(workspaceId);

    this.queryClient.setQueryData<NotificationsResponse>(queryKey, (old) => {
      if (!old) {
        return {
          notifications: [notification],
          unreadCount: notification.read ? 0 : 1,
        };
      }

      // Ignore if we already have it (e.g. our own action echoed back).
      if (old.notifications.some((n) => n.id === notification.id)) return old;

      return {
        notifications: [notification, ...old.notifications],
        unreadCount: old.unreadCount + (notification.read ? 0 : 1),
      };
    });
  }

  private upsertIssue(issue: Issue) {
    const teamKey = this.issueQuery.keys.teamIssues(issue.teamId);

    // Only touch caches that already exist; don't populate teams we aren't
    // viewing.
    this.queryClient.setQueryData<Issue[]>(teamKey, (old) => {
      if (!old) return old;
      if (old.some((i) => i.id === issue.id)) {
        return old.map((i) => (i.id === issue.id ? issue : i));
      }

      // Team issue lists contain only top-level issues. Realtime create/update
      // events for sub-issues should refresh their detail cache without adding
      // them as standalone cards or rows.
      if (issue.parentIssueId !== null) return old;

      return [...old, issue];
    });

    this.queryClient.setQueryData<Issue>(
      this.issueQuery.keys.issue(issue.id),
      (old) => (old ? issue : old),
    );
  }

  private removeIssue(issue: Issue) {
    const teamKey = this.issueQuery.keys.teamIssues(issue.teamId);

    this.queryClient.setQueryData<Issue[]>(teamKey, (old) =>
      old ? old.filter((i) => i.id !== issue.id) : old,
    );
  }

  private upsertSprint(workspaceId: string, sprint: Sprint) {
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

  private removeSprint(
    workspaceId: string,
    removed: { id: string; teamId: string },
  ) {
    const key = this.sprintQuery.keys.teamSprints(workspaceId, removed.teamId);

    this.queryClient.setQueryData<Sprint[]>(key, (old) =>
      old ? old.filter((s) => s.id !== removed.id) : old,
    );

    // A deleted sprint nulls its issues' sprintId server-side (see
    // SprintMutation.delete); resync so those issues fall back to "No sprint".
    this.queryClient.invalidateQueries({ queryKey: ['issue'] });
  }
}
