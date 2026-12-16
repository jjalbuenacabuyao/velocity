import { AttachmentInput } from '@_shared/types';

export const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024;

export type AttachmentUploadHandle = {
  done: Promise<AttachmentInput>;
  abort: () => Promise<void>;
};

/**
 * File uploads have not been moved to the new server yet: every upload fails,
 * and there is nothing to remove.
 */
export abstract class AttachmentStorage {
  protected abstract readonly bucket: string;

  upload(
    _file: File,
    _issueId: string,
    _onProgress: (percent: number) => void,
  ): AttachmentUploadHandle {
    return {
      done: Promise.reject(new Error('File uploads are not available yet')),
      abort: async () => undefined,
    };
  }

  async remove(_paths: string[]): Promise<void> {
    return;
  }
}
