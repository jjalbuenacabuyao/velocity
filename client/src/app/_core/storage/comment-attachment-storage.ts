import { Service } from '@angular/core';
import * as tus from 'tus-js-client';
import { supabase } from '@core/auth';
import { CommentAttachmentInput } from '@_shared/types';
import { environment } from '../../../environments/environment';

const BUCKET = 'comment-attachments';

const CHUNK_SIZE = 6 * 1024 * 1024;

export const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024;

export const MAX_ATTACHMENTS_PER_COMMENT = 10;

export type AttachmentUploadHandle = {
  done: Promise<CommentAttachmentInput>;
  abort: () => Promise<void>;
};

@Service()
export class CommentAttachmentStorage {
  upload(
    file: File,
    issueId: string,
    onProgress: (percent: number) => void,
  ): AttachmentUploadHandle {
    let upload: tus.Upload | null = null;
    let aborted = false;

    const done = (async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) throw new Error('Not authenticated');

      const path = `${session.user.id}/${issueId}/${crypto.randomUUID()}-${sanitizeFileName(file.name)}`;
      const contentType = file.type || 'application/octet-stream';

      return new Promise<CommentAttachmentInput>((resolve, reject) => {
        upload = new tus.Upload(file, {
          endpoint: `${environment.supabaseUrl}/storage/v1/upload/resumable`,
          chunkSize: CHUNK_SIZE,
          uploadDataDuringCreation: false,
          storeFingerprintForResuming: false,
          removeFingerprintOnSuccess: true,
          retryDelays: [0, 3000, 5000, 10000, 20000],
          headers: {
            authorization: `Bearer ${session.access_token}`,
            'x-upsert': 'false',
          },
          metadata: {
            bucketName: BUCKET,
            objectName: path,
            contentType,
            cacheControl: '3600',
          },
          onProgress: (sent, total) => {
            onProgress(total === 0 ? 0 : Math.round((sent / total) * 100));
          },
          onError: (error) => {
            void upload?.abort(true).catch(() => undefined);
            reject(error);
          },
          onSuccess: () => {
            const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);

            resolve({
              fileName: file.name,
              path,
              url: data.publicUrl,
              mimeType: contentType,
              size: file.size,
            });
          },
        });

        if (aborted) {
          reject(new Error('Upload cancelled'));
          return;
        }

        upload.start();
      });
    })();

    return {
      done,
      abort: async () => {
        aborted = true;
        await upload?.abort(true).catch(() => undefined);
      },
    };
  }

  async remove(paths: string[]): Promise<void> {
    if (paths.length === 0) return;

    await supabase.storage.from(BUCKET).remove(paths);
  }
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-100);
}
