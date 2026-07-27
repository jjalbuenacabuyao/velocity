import { Base } from './base';

/**
 * The shape every stored attachment shares, whatever it hangs off. It is what
 * `vel-attachment-list` renders, so a comment's and an issue's files can go
 * through the same widget.
 */
export type AttachmentView = Base & {
  fileName: string;
  /** Object path inside the attachment's Storage bucket. */
  path: string;
  url: string;
  mimeType: string;
  size: number;
};

/**
 * What the client posts once the bytes are already in Storage.
 */
export type AttachmentInput = Pick<
  AttachmentView,
  'fileName' | 'path' | 'url' | 'mimeType' | 'size'
>;
