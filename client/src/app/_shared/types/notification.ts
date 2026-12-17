import { Base } from './base';
import { User } from './user';

export type NotificationType = 'comment' | 'activity';

export type NotificationIssue = {
  id: string;
  issueKey: string;
  title: string;
  teamId: string;
};

export type Notification = Base & {
  recipientId: string;
  issueId: string;
  issue?: NotificationIssue;
  actorId: string | null;
  actor?: Pick<User, 'id' | 'firstName' | 'lastName' | 'thumbnail'> | null;
  type: NotificationType;
  message: string;
  read: boolean;
  readAt: string | null;
};

export type NotificationsResponse = {
  notifications: Notification[];
  unreadCount: number;
};
