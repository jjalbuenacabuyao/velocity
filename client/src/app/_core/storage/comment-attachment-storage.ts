import { Service } from '@angular/core';
import { AttachmentStorage } from './attachment-storage';

export {
  MAX_ATTACHMENT_BYTES,
  type AttachmentUploadHandle,
} from './attachment-storage';

export const MAX_ATTACHMENTS_PER_COMMENT = 10;

@Service()
export class CommentAttachmentStorage extends AttachmentStorage {
  protected readonly bucket = 'comment-attachments';
}
