import { AttachmentInput, AttachmentView } from './attachment';

export type CommentAttachment = AttachmentView & {
  commentId: string;
};

/**
 * What the client posts once the bytes are already in Storage. `id` is set only
 * for attachments the comment already has, which an edit keeps.
 */
export type CommentAttachmentInput = AttachmentInput & { id?: string };
