import { AttachmentInput, AttachmentView } from './attachment';

export type IssueAttachment = AttachmentView & {
  issueId: string;
};

/** What the client posts once the bytes are already in Storage. */
export type IssueAttachmentInput = AttachmentInput;

export type CreateIssueAttachmentsRequest = {
  attachments: IssueAttachmentInput[];
};
