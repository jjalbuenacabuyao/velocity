import { Base } from './base';

export type CommentAttachment = Base & {
  commentId: string;
  fileName: string;
  /** Object path inside the `comment-attachment` bucket. */
  path: string;
  url: string;
  mimeType: string;
  size: number;
};

/**
 * What the client posts once the bytes are already in Storage. `id` is set only
 * for attachments the comment already has, which an edit keeps.
 */
export type CommentAttachmentInput = Pick<
  CommentAttachment,
  'fileName' | 'path' | 'url' | 'mimeType' | 'size'
> & { id?: string };
