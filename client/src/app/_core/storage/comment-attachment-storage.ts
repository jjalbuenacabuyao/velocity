import { Service } from '@angular/core';
import * as tus from 'tus-js-client';
import { supabase } from '@core/auth';
import { CommentAttachmentInput } from '@_shared/types';
import { environment } from '../../../environments/environment';

const BUCKET = 'comment-attachments';

/** Supabase's resumable endpoint only accepts 6MB chunks (except the last one). */
const CHUNK_SIZE = 6 * 1024 * 1024;

/** Matches the per-file limit configured on the bucket. */
export const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024;

export const MAX_ATTACHMENTS_PER_COMMENT = 10;

export type AttachmentUploadHandle = {
  /** Resolves with the metadata to post to the API once the bytes are stored. */
  done: Promise<CommentAttachmentInput>;
  /** Cancels the upload and tells Storage to drop whatever was written. */
  abort: () => Promise<void>;
};

/**
 * Uploads comment attachments to the public Supabase Storage
 * `comment-attachment` bucket over the resumable (TUS) endpoint, so a dropped
 * connection resumes from the last committed 6MB chunk instead of restarting.
 *
 * The object path is `<authUserId>/<issueId>/<uuid>-<fileName>`: the leading
 * auth-uid folder is what Storage RLS keys on, and the random segment keeps
 * every attachment a distinct object so deleting one comment can never pull a
 * file out from under another.
 */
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
          // Supabase rejects creation requests that carry data.
          uploadDataDuringCreation: false,
          // Every upload gets a fresh object path, so a stored fingerprint could
          // only ever resume into the *previous* path. In-flight retries below
          // are what make the upload resumable.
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
            // Drop the half-written object so a retry does not leave it behind.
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
