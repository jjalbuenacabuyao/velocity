import { Service } from '@angular/core';
import { AttachmentStorage } from './attachment-storage';

export {
  MAX_ATTACHMENT_BYTES,
  type AttachmentUploadHandle,
} from './attachment-storage';

/**
 * Higher than the per-comment cap: an issue's files accumulate over its whole
 * life, where a comment's are posted in one shot.
 */
export const MAX_ATTACHMENTS_PER_ISSUE = 20;

@Service()
export class IssueAttachmentStorage extends AttachmentStorage {
  protected readonly bucket = 'issue-attachments';
}
