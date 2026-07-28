import * as tus from 'tus-js-client';
import { supabase } from '@core/auth';
import { AttachmentInput } from '@_shared/types';
import { environment } from '../../../environments/environment';

/** Supabase's resumable endpoint rejects any other chunk size. */
const CHUNK_SIZE = 6 * 1024 * 1024;

export const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024;

export type AttachmentUploadHandle = {
  done: Promise<AttachmentInput>;
  abort: () => Promise<void>;
};

/**
 * Resumable (TUS) upload straight from the browser to a Supabase Storage
 * bucket — the bytes never pass through our API. Objects are keyed
 * `<auth-uid>/<issueId>/<uuid>-<name>` so Storage RLS policies keyed on
 * `auth.uid()` apply, and so the server can verify the caller could only have
 * uploaded what it is now claiming.
 *
 * Subclasses only pick a bucket; everything else is shared.
 */
export abstract class AttachmentStorage {
  protected abstract readonly bucket: string;

  upload(
    file: File,
    issueId: string,
    onProgress: (percent: number) => void,
  ): AttachmentUploadHandle {
    const bucket = this.bucket;
    let upload: tus.Upload | null = null;
    let aborted = false;
    let settled = false;

    const done = (async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) throw new Error('Not authenticated');

      const path = `${session.user.id}/${issueId}/${crypto.randomUUID()}-${sanitizeFileName(file.name)}`;
      const contentType = file.type || 'application/octet-stream';

      return new Promise<AttachmentInput>((resolve, reject) => {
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
            bucketName: bucket,
            objectName: path,
            contentType,
            cacheControl: '3600',
          },
          onProgress: (sent, total) => {
            onProgress(total === 0 ? 0 : Math.round((sent / total) * 100));
          },
          onError: (error) => {
            settled = true;
            void upload?.abort(true).catch(() => undefined);
            reject(error);
          },
          onSuccess: () => {
            settled = true;

            const { data } = supabase.storage.from(bucket).getPublicUrl(path);

            resolve({
              fileName: file.name,
              path,
              url: data.publicUrl,
              mimeType: contentType,
              size: file.size,
            });
          },
        });

        // Cancelling before the session resolves would otherwise start an
        // upload nobody is waiting for.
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
        if (settled) return;

        await upload?.abort(true).catch(() => undefined);
      },
    };
  }

  async remove(paths: string[]): Promise<void> {
    if (paths.length === 0) return;

    await supabase.storage.from(this.bucket).remove(paths);
  }
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-100);
}
