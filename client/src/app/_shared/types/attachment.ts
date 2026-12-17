import { Base } from './base';

/**
 * The shape every stored attachment shares, whatever it hangs off. It is what
 * `vel-attachment-list` renders, so a comment's and an issue's files can go
 * through the same widget.
 */
export type AttachmentView = Base & {
  fileName: string;
  /** Where the file is served from, to anyone who may see the issue. */
  url: string;
  mimeType: string;
  size: number;
};

/** Names a finished upload, or a file a comment already has. */
export type AttachmentInput = { id: string };
