import { Base } from './base';
import { AttachmentInput } from './attachment';
import { CommentAttachment } from './comment-attachment';
import { User } from './user';

export type Comment = Base & {
  content: string;
  issueId: string | null;
  sprintId: string | null;
  parentCommentId: string | null;
  replies: Comment[];
  attachments: CommentAttachment[];
  createdBy: Pick<User, 'id' | 'firstName' | 'lastName' | 'thumbnail'>;
};

export type CreateCommentRequest = {
  content: string;
  parentCommentId?: string;
  attachments?: AttachmentInput[];
};

export type UpdateCommentRequest = {
  content: string;
  /** Omit to leave the attachments untouched; send a set to replace them. */
  attachments?: AttachmentInput[];
};
