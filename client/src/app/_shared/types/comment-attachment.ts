import { AttachmentView } from './attachment';

export type CommentAttachment = AttachmentView & {
  commentId: string;
};
