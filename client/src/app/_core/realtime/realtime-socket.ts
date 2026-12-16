import { Service } from '@angular/core';
import { environment } from '../../../environments/environment';
import { supabase } from '@core/auth';
import { Issue, Notification, Sprint } from '@_shared/types';

// The wire contract. There is no subscribe protocol (see
// Velocity.Server/internal/realtime/hub.go, whose readPump discards all inbound frames)
// — the server decides who receives what (issue events only reach members who
// can see the issue) — so consumers just filter by type here.
export type RealtimeEvent =
  | { type: 'notification'; data: Notification }
  | { type: 'issue:created'; data: Issue }
  | { type: 'issue:updated'; data: Issue }
  | { type: 'issue:deleted'; data: IssueRemoved }
  | { type: 'issue:feed-updated'; data: { issueId: string } }
  | { type: 'sprint:upserted'; data: Sprint }
  | { type: 'sprint:removed'; data: { id: string; teamId: string } };

// Id-only, so a member who just lost sight of an issue (e.g. it moved to a team
// they aren't in) can drop it without receiving its contents.
export type IssueRemoved = Pick<Issue, 'id' | 'teamId' | 'workspaceId'>;

export type RealtimeEventHandler = (
  event: RealtimeEvent,
  workspaceId: string,
) => void;

export type RealtimeOpenHandler = (
  workspaceId: string,
  isReconnect: boolean,
) => void;

const MAX_RECONNECT_DELAY = 30_000;

@Service()
export class RealtimeSocket {
  private socket: WebSocket | null = null;
  private connectedWorkspaceId: string | null = null;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private closedByClient = false;
  private refs = 0;

  private readonly eventHandlers = new Set<RealtimeEventHandler>();
  private readonly openHandlers = new Set<RealtimeOpenHandler>();

  get workspaceId(): string | null {
    return this.connectedWorkspaceId;
  }

  acquire(workspaceId: string): () => void {
    this.refs += 1;

    if (this.connectedWorkspaceId !== workspaceId) {
      this.open(workspaceId);
    }

    let released = false;
    return () => {
      if (released) return;
      released = true;

      this.refs -= 1;
      if (this.refs <= 0) {
        this.refs = 0;
        this.close();
      }
    };
  }

  subscribe(handler: RealtimeEventHandler): () => void {
    this.eventHandlers.add(handler);
    return () => this.eventHandlers.delete(handler);
  }

  onOpen(handler: RealtimeOpenHandler): () => void {
    this.openHandlers.add(handler);
    return () => this.openHandlers.delete(handler);
  }

  private close() {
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

  private open(workspaceId: string) {
    // Tear down any socket pointed at the previous workspace first.
    this.close();
    this.connectedWorkspaceId = workspaceId;
    this.closedByClient = false;

    void this.openSocket(workspaceId);
  }

  private async openSocket(workspaceId: string) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;

    if (this.closedByClient || this.connectedWorkspaceId !== workspaceId)
      return;

    const base = environment.apiBaseUrl;
    const { host, secure } = base
      ? {
          host: new URL(base).host,
          secure: new URL(base).protocol === 'https:',
        }
      : {
          host: location.host,
          secure: location.protocol === 'https:',
        };
    const scheme = secure ? 'wss' : 'ws';
    const url = `${scheme}://${host}/api/workspaces/${workspaceId}/ws?token=${encodeURIComponent(token)}`;
    const socket = new WebSocket(url);
    this.socket = socket;

    socket.addEventListener('open', () => {
      const isReconnect = this.reconnectAttempts > 0;
      this.reconnectAttempts = 0;
      for (const handler of this.openHandlers)
        handler(workspaceId, isReconnect);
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
    if (this.closedByClient || this.connectedWorkspaceId !== workspaceId)
      return;

    const delay = Math.min(
      1000 * 2 ** this.reconnectAttempts,
      MAX_RECONNECT_DELAY,
    );
    this.reconnectAttempts += 1;

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.connectedWorkspaceId === workspaceId) {
        void this.openSocket(workspaceId);
      }
    }, delay);
  }

  private handleMessage(workspaceId: string, raw: string) {
    let event: RealtimeEvent;
    try {
      event = JSON.parse(raw) as RealtimeEvent;
    } catch {
      return;
    }

    for (const handler of this.eventHandlers) handler(event, workspaceId);
  }
}
