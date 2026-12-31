import { Thread } from './thread';
import { User } from './user';

export type Mentionable = Pick<
  User,
  'id' | 'firstName' | 'lastName' | 'thumbnail'
>;

/** Where a text is, which decides who it can mention. A new issue has its team. */
export type MentionScope = {
  workspaceId: string;
  type: Thread['type'] | 'team';
  id: string;
};
