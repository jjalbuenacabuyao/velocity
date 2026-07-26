import { TestBed } from '@angular/core/testing';
import * as tus from 'tus-js-client';
import {
  CommentAttachmentStorage,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS_PER_COMMENT,
} from '@core/storage/comment-attachment-storage';
import { flushAsync } from '@testing/query';
import {
  stubNoSession,
  stubSession,
  stubStorageBucket,
} from '@testing/supabase';

type UploadOptions = {
  endpoint: string;
  chunkSize: number;
  headers: Record<string, string>;
  metadata: Record<string, string>;
  onProgress: (sent: number, total: number) => void;
  onError: (error: Error) => void;
  onSuccess: () => void;
};

/** Captures the tus.Upload instances the service constructs. */
function stubTus() {
  const uploads: {
    options: UploadOptions;
    start: ReturnType<typeof vi.fn>;
    abort: ReturnType<typeof vi.fn>;
  }[] = [];

  vi.spyOn(tus, 'Upload').mockImplementation(function (
    this: unknown,
    _file: unknown,
    options: UploadOptions,
  ) {
    const instance = {
      options,
      start: vi.fn(),
      abort: vi.fn().mockResolvedValue(undefined),
    };
    uploads.push(instance);

    return instance as never;
  } as never);

  return uploads;
}

describe('CommentAttachmentStorage', () => {
  let storage: CommentAttachmentStorage;

  beforeEach(() => {
    storage = TestBed.inject(CommentAttachmentStorage);
    stubSession('token-1');
  });

  it('publishes the limits the composer enforces', () => {
    expect(MAX_ATTACHMENT_BYTES).toBe(20 * 1024 * 1024);
    expect(MAX_ATTACHMENTS_PER_COMMENT).toBe(10);
  });

  describe('upload', () => {
    const file = () =>
      new File(['content'], 'my report.pdf', { type: 'application/pdf' });

    it('starts a resumable upload against the Supabase TUS endpoint', async () => {
      const uploads = stubTus();

      storage.upload(file(), 'i1', () => undefined);
      await flushAsync();

      expect(uploads).toHaveLength(1);
      expect(uploads[0].options.endpoint).toContain(
        '/storage/v1/upload/resumable',
      );
      expect(uploads[0].start).toHaveBeenCalled();
    });

    it('authorises the upload with the current access token', async () => {
      const uploads = stubTus();

      storage.upload(file(), 'i1', () => undefined);
      await flushAsync();

      expect(uploads[0].options.headers['authorization']).toBe(
        'Bearer token-1',
      );
      expect(uploads[0].options.headers['x-upsert']).toBe('false');
    });

    it('targets the comment-attachments bucket', async () => {
      const uploads = stubTus();

      storage.upload(file(), 'i1', () => undefined);
      await flushAsync();

      expect(uploads[0].options.metadata['bucketName']).toBe(
        'comment-attachments',
      );
    });

    it('uses a 6 MB chunk size', async () => {
      // Supabase's resumable endpoint rejects other chunk sizes.
      const uploads = stubTus();

      storage.upload(file(), 'i1', () => undefined);
      await flushAsync();

      expect(uploads[0].options.chunkSize).toBe(6 * 1024 * 1024);
    });

    it('namespaces the object path by user and issue, and sanitises the name', async () => {
      const uploads = stubTus();

      storage.upload(file(), 'i1', () => undefined);
      await flushAsync();

      const path = uploads[0].options.metadata['objectName'];
      expect(path.startsWith('auth-user-1/i1/')).toBe(true);
      expect(path.endsWith('my_report.pdf')).toBe(true);
      expect(path).not.toContain(' ');
    });

    it('falls back to a generic content type for a typeless file', async () => {
      const uploads = stubTus();

      storage.upload(new File(['x'], 'blob'), 'i1', () => undefined);
      await flushAsync();

      expect(uploads[0].options.metadata['contentType']).toBe(
        'application/octet-stream',
      );
    });

    it('reports progress as a whole percentage', async () => {
      const uploads = stubTus();
      const percentages: number[] = [];

      storage.upload(file(), 'i1', (percent) => percentages.push(percent));
      await flushAsync();

      uploads[0].options.onProgress(0, 200);
      uploads[0].options.onProgress(101, 200);
      uploads[0].options.onProgress(200, 200);

      expect(percentages).toEqual([0, 51, 100]);
    });

    it('reports zero rather than NaN for an empty file', async () => {
      const uploads = stubTus();
      const percentages: number[] = [];

      storage.upload(file(), 'i1', (percent) => percentages.push(percent));
      await flushAsync();

      uploads[0].options.onProgress(0, 0);

      expect(percentages).toEqual([0]);
    });

    it('resolves with the attachment record on success', async () => {
      const uploads = stubTus();
      stubStorageBucket({
        getPublicUrl: vi
          .fn()
          .mockReturnValue({ data: { publicUrl: 'https://cdn.test/x.pdf' } }),
      });

      const handle = storage.upload(file(), 'i1', () => undefined);
      await flushAsync();
      uploads[0].options.onSuccess();

      await expect(handle.done).resolves.toMatchObject({
        fileName: 'my report.pdf',
        url: 'https://cdn.test/x.pdf',
        mimeType: 'application/pdf',
        size: 7,
      });
    });

    it('rejects and tears the upload down on error', async () => {
      const uploads = stubTus();
      const handle = storage.upload(file(), 'i1', () => undefined);
      await flushAsync();

      const failure = new Error('network');
      uploads[0].options.onError(failure);

      await expect(handle.done).rejects.toBe(failure);
      expect(uploads[0].abort).toHaveBeenCalledWith(true);
    });

    it('refuses to upload when nobody is signed in', async () => {
      stubNoSession();
      const uploads = stubTus();

      const handle = storage.upload(file(), 'i1', () => undefined);

      await expect(handle.done).rejects.toThrow('Not authenticated');
      expect(uploads).toHaveLength(0);
    });

    it('never starts an upload cancelled before the token arrived', async () => {
      // The user can hit cancel while the session lookup is still pending.
      const uploads = stubTus();
      const handle = storage.upload(file(), 'i1', () => undefined);
      // Observe the rejection now, not after the awaits below: `done` settles
      // once the pending session resolves, and a rejection nobody is listening
      // to at that moment surfaces as an unhandled error.
      const rejected = expect(handle.done).rejects.toThrow('Upload cancelled');

      await handle.abort();
      await flushAsync();

      await rejected;
      expect(uploads[0]?.start).not.toHaveBeenCalled();
    });

    it('aborts an upload already in flight', async () => {
      const uploads = stubTus();
      const handle = storage.upload(file(), 'i1', () => undefined);
      await flushAsync();

      await handle.abort();

      expect(uploads[0].abort).toHaveBeenCalledWith(true);
    });
  });

  describe('remove', () => {
    it('deletes the given paths from the bucket', async () => {
      const { bucket, from } = stubStorageBucket();

      await storage.remove(['a/b.pdf', 'a/c.pdf']);

      expect(from).toHaveBeenCalledWith('comment-attachments');
      expect(bucket.remove).toHaveBeenCalledWith(['a/b.pdf', 'a/c.pdf']);
    });

    it('does not call out at all for an empty list', async () => {
      const { from } = stubStorageBucket();

      await storage.remove([]);

      expect(from).not.toHaveBeenCalled();
    });
  });
});
