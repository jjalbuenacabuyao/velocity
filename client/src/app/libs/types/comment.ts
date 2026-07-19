import { Base } from './base';
import { User } from './user';

export type Comment = Base & {
  content: string;
  issueId: string;
  parentCommentId: string | null;
  replies: Comment[];
  createdBy: Pick<User, 'id' | 'firstName' | 'lastName'>;
};

export type CreateCommentRequest = {
  content: string;
  parentCommentId?: string;
};

export type UpdateCommentRequest = {
  content: string;
};
