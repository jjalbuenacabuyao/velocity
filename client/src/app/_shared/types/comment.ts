import { Base } from './base';
import { CommentAttachment, CommentAttachmentInput } from './comment-attachment';
import { User } from './user';

export type Comment = Base & {
  content: string;
  issueId: string;
  parentCommentId: string | null;
  replies: Comment[];
  attachments: CommentAttachment[];
  createdBy: Pick<User, 'id' | 'firstName' | 'lastName'>;
};

export type CreateCommentRequest = {
  content: string;
  parentCommentId?: string;
  attachments?: CommentAttachmentInput[];
};

export type UpdateCommentRequest = {
  content: string;
  /** Omit to leave the attachments untouched; send a set to replace them. */
  attachments?: CommentAttachmentInput[];
};
