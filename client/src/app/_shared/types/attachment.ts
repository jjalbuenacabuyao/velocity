import { Base } from './base';

export type AttachmentView = Base & {
  fileName: string;
  url: string;
  mimeType: string;
  size: number;
};

export type AttachmentInput = { id: string };
