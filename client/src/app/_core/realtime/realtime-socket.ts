import { inject, Service } from '@angular/core';
import { Session } from '@core/auth';
import { Issue, Notification, Sprint } from '@_shared/types';
import { withCalendarDates } from '@_shared/utils/calendar-dates';
import { ECHO_FACTORY, EchoClient } from './echo-client';

export type RealtimeEvent =
  | { type: 'notification'; data: Notification }
  | { type: 'issue:created'; data: IssueSent }
  | { type: 'issue:updated'; data: IssueSent }
  | { type: 'issue:deleted'; data: IssueRemoved }
  | { type: 'issue:feed-updated'; data: { issueId: string } }
  | { type: 'sprint:upserted'; data: Sprint }
  | { type: 'sprint:removed'; data: { id: string; teamId: string } }
  | { type: 'sprint:feed-updated'; data: { sprintId: string } };

// Without the description, which has no length limit: a page that shows it
// fetches it.
export type IssueSent = Omit<Issue, 'description'>;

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

const EVENT_TYPES: RealtimeEvent['type'][] = [
  'notification',
  'issue:created',
  'issue:updated',
  'issue:deleted',
  'issue:feed-updated',
  'sprint:upserted',
  'sprint:removed',
  'sprint:feed-updated',
];

@Service()
export class RealtimeSocket {
  private readonly session = inject(Session);
  private readonly createEcho = inject(ECHO_FACTORY);

  private echo: EchoClient | null = null;
  private connectedWorkspaceId: string | null = null;
  private refs = 0;

  private readonly eventHandlers = new Set<RealtimeEventHandler>();
  private readonly openHandlers = new Set<RealtimeOpenHandler>();
  // Kept across connections: a channel that opens again may have missed events
  // while it was closed, even on a brand new socket.
  private readonly openedChannels = new Set<string>();

  get workspaceId(): string | null {
    return this.connectedWorkspaceId;
  }

  get socketId(): string | undefined {
    return this.echo?.socketId();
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
    // Disconnecting drops the channel. Leaving it first would queue an
    // unsubscribe for a socket that has closed by the time it is sent.
    this.echo?.disconnect();
    this.echo = null;
    this.connectedWorkspaceId = null;
  }

  private open(workspaceId: string) {
    this.close();

    const userId = this.session.userId();
    if (!userId) return;

    this.connectedWorkspaceId = workspaceId;
    this.echo = this.createEcho();
    const channelName = `workspaces.${workspaceId}.users.${userId}`;

    const channel = this.echo.private(channelName);

    channel.subscribed(() => {
      const isReconnect = this.openedChannels.has(channelName);
      this.openedChannels.add(channelName);
      for (const handler of this.openHandlers) {
        handler(workspaceId, isReconnect);
      }
    });

    for (const type of EVENT_TYPES) {
      // The leading dot makes Echo use the name as it is.
      channel.listen(`.${type}`, (data) => {
        const event = {
          type,
          data: withCalendarDates(data),
        } as RealtimeEvent;
        for (const handler of this.eventHandlers) handler(event, workspaceId);
      });
    }
  }
}
