import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import * as tus from 'tus-js-client';
import { AttachmentInput } from '@_shared/types';

export const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024;

export const MAX_ATTACHMENTS_PER_COMMENT = 10;

/**
 * Higher than the per-comment cap: an issue's files accumulate over its whole
 * life, where a comment's are posted in one shot.
 */
export const MAX_ATTACHMENTS_PER_ISSUE = 20;

/** Kept under the server's 2 MiB limit on a request body. */
const CHUNK_SIZE = 1024 * 1024;

/** The issue a file is uploaded to. */
export type AttachmentTarget = {
  workspaceId: string;
  issueId: string;
};

export type AttachmentUploadHandle = {
  done: Promise<AttachmentInput>;
  abort: () => Promise<void>;
};

/**
 * Resumable (tus) uploads to the server: a file arrives in parts, so a dropped
 * connection costs only the part in flight. A finished upload is nobody's
 * attachment until it is posted to an issue or a comment.
 */
@Service()
export class AttachmentStorage {
  private http = inject(HttpClient);

  upload(
    file: File,
    target: AttachmentTarget,
    onProgress: (percent: number) => void,
  ): AttachmentUploadHandle {
    let upload!: tus.Upload;
    let settled = false;

    const done = new Promise<AttachmentInput>((resolve, reject) => {
      upload = new tus.Upload(file, {
        // tus resolves the server's Location against this, so it is absolute.
        endpoint: new URL(uploadsUrl(target), location.origin).href,
        chunkSize: CHUNK_SIZE,
        storeFingerprintForResuming: false,
        retryDelays: [0, 3000, 5000, 10000, 20000],
        metadata: { filename: file.name },
        onBeforeRequest: (request) => {
          // HttpClient adds this by itself; tus sends its own requests.
          const token = xsrfToken();
          if (token) request.setHeader('X-XSRF-TOKEN', token);
        },
        onProgress: (sent, total) => {
          onProgress(total === 0 ? 0 : Math.round((sent / total) * 100));
        },
        onError: (error) => {
          settled = true;
          void upload.abort(true).catch(() => undefined);
          reject(error);
        },
        onSuccess: () => {
          settled = true;
          resolve({ id: upload.url!.split('/').pop()! });
        },
      });

      upload.start();
    });

    return {
      done,
      // Aborting a finished upload would delete it from under its owner.
      abort: async () => {
        if (settled) return;

        await upload.abort(true).catch(() => undefined);
      },
    };
  }

  /**
   * Throws away a finished upload that was never posted. A failure is ignored:
   * the server clears abandoned uploads out itself.
   */
  async discard(target: AttachmentTarget, id: string): Promise<void> {
    await lastValueFrom(
      this.http.delete<void>(`${uploadsUrl(target)}/${id}`),
    ).catch(() => undefined);
  }
}

function uploadsUrl({ workspaceId, issueId }: AttachmentTarget): string {
  return `/api/workspaces/${workspaceId}/issues/${issueId}/uploads`;
}

function xsrfToken(): string | null {
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]*)/);

  return match ? decodeURIComponent(match[1]) : null;
}
