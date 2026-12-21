import { AttachmentInput, AttachmentView } from './attachment';

/** A file on an issue or a sprint itself, not on one of their comments. */
export type ThreadAttachment = AttachmentView & {
  issueId: string | null;
  sprintId: string | null;
};

export type CreateAttachmentsRequest = {
  attachments: AttachmentInput[];
};
