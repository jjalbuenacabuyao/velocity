import { AttachmentInput, AttachmentView } from './attachment';

export type IssueAttachment = AttachmentView & {
  issueId: string;
};

export type CreateIssueAttachmentsRequest = {
  attachments: AttachmentInput[];
};
