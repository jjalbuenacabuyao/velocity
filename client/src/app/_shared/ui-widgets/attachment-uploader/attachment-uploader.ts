import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideFile,
  lucideImage,
  lucidePaperclip,
  lucideX,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmProgressImports } from '@spartan-ng/helm/progress';
import { toast } from '@spartan-ng/brain/sonner';
import {
  AttachmentUploadHandle,
  CommentAttachmentStorage,
  MAX_ATTACHMENTS_PER_COMMENT,
  MAX_ATTACHMENT_BYTES,
} from '@core/storage/comment-attachment-storage';
import { CommentAttachment, CommentAttachmentInput } from '@_shared/types';
import { formatBytes } from '@_shared/utils';

type UploadItem = {
  /** Local id — the attachment has no server id until the comment is saved. */
  key: string;
  fileName: string;
  size: number;
  mimeType: string;
  state: 'uploading' | 'done' | 'error';
  progress: number;
  attachment?: CommentAttachmentInput;
  handle?: AttachmentUploadHandle;
  /** Kept so a failed upload can be retried without re-picking the file. */
  file?: File;
};

@Component({
  selector: 'vel-attachment-uploader',
  imports: [HlmButtonImports, HlmProgressImports, NgIcon],
  templateUrl: './attachment-uploader.html',
  styleUrl: './attachment-uploader.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  viewProviders: [
    provideIcons({ lucideFile, lucideImage, lucidePaperclip, lucideX }),
  ],
})
export class AttachmentUploader {
  private storage = inject(CommentAttachmentStorage);

  readonly issueId = input.required<string>();
  readonly disabled = input(false);
  readonly hideTrigger = input(false);
  readonly compact = input(false);

  private readonly fileInput =
    viewChild.required<ElementRef<HTMLInputElement>>('fileInput');

  protected readonly items = signal<UploadItem[]>([]);
  protected readonly dragging = signal(false);

  private persistedPaths = new Set<string>();

  readonly attachments = computed(() =>
    this.items()
      .map((item) => item.attachment)
      .filter((attachment) => attachment !== undefined),
  );

  readonly uploading = computed(() =>
    this.items().some((item) => item.state === 'uploading'),
  );

  readonly hasItems = computed(() => this.items().length > 0);

  readonly removedPersistedPaths = signal<string[]>([]);

  protected readonly formatBytes = formatBytes;

  seed(attachments: CommentAttachment[]): void {
    this.persistedPaths = new Set(attachments.map((a) => a.path));
    this.removedPersistedPaths.set([]);
    this.items.set(
      attachments.map((attachment) => ({
        key: attachment.id,
        fileName: attachment.fileName,
        size: attachment.size,
        mimeType: attachment.mimeType,
        state: 'done' as const,
        progress: 100,
        attachment: {
          id: attachment.id,
          fileName: attachment.fileName,
          path: attachment.path,
          url: attachment.url,
          mimeType: attachment.mimeType,
          size: attachment.size,
        },
      })),
    );
  }

  openFilePicker(): void {
    if (this.disabled()) return;

    this.fileInput().nativeElement.click();
  }

  reset(): void {
    this.persistedPaths = new Set();
    this.removedPersistedPaths.set([]);
    this.items.set([]);
  }

  async discard(): Promise<void> {
    const items = this.items();
    const persisted = this.persistedPaths;
    this.reset();

    await Promise.all(
      items
        .filter((item) => item.state === 'uploading')
        .map((item) => item.handle?.abort()),
    );

    const paths = items
      .map((item) => item.attachment?.path)
      .filter((path) => path !== undefined)
      .filter((path) => !persisted.has(path));

    await this.storage.remove(paths);
  }

  protected onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.addFiles(Array.from(input.files ?? []));
    input.value = '';
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    if (this.disabled()) return;

    this.addFiles(Array.from(event.dataTransfer?.files ?? []));
  }

  onDragOver(event: DragEvent): void {
    if (this.disabled()) return;

    event.preventDefault();
    this.dragging.set(true);
  }

  onDragLeave(): void {
    this.dragging.set(false);
  }

  protected async remove(key: string): Promise<void> {
    const item = this.items().find((candidate) => candidate.key === key);
    if (!item) return;

    this.items.update((items) =>
      items.filter((candidate) => candidate.key !== key),
    );

    if (item.state === 'uploading') await item.handle?.abort();

    const path = item.attachment?.path;
    if (!path) return;

    if (this.persistedPaths.has(path)) {
      this.removedPersistedPaths.update((paths) => [...paths, path]);
      return;
    }

    await this.storage.remove([path]);
  }

  protected retry(key: string): void {
    const item = this.items().find((candidate) => candidate.key === key);
    if (!item?.file) return;

    const file = item.file;
    this.items.update((items) =>
      items.filter((candidate) => candidate.key !== key),
    );
    this.startUpload(file);
  }

  protected isImage(mimeType: string): boolean {
    return mimeType.startsWith('image/');
  }

  private addFiles(files: File[]): void {
    if (files.length === 0) return;

    const room = MAX_ATTACHMENTS_PER_COMMENT - this.items().length;
    if (room <= 0) {
      toast.error(`You can attach up to ${MAX_ATTACHMENTS_PER_COMMENT} files.`);
      return;
    }

    if (files.length > room) {
      toast.error(`You can attach up to ${MAX_ATTACHMENTS_PER_COMMENT} files.`);
      files = files.slice(0, room);
    }

    for (const file of files) {
      if (file.size > MAX_ATTACHMENT_BYTES) {
        toast.error(
          `${file.name} is larger than ${formatBytes(MAX_ATTACHMENT_BYTES)}.`,
        );
        continue;
      }

      this.startUpload(file);
    }
  }

  private startUpload(file: File): void {
    const key = crypto.randomUUID();

    const handle = this.storage.upload(file, this.issueId(), (percent) =>
      this.patchItem(key, { progress: percent }),
    );

    this.items.update((items) => [
      ...items,
      {
        key,
        fileName: file.name,
        size: file.size,
        mimeType: file.type || 'application/octet-stream',
        state: 'uploading',
        progress: 0,
        handle,
        file,
      },
    ]);

    handle.done
      .then((attachment) =>
        this.patchItem(key, { state: 'done', progress: 100, attachment }),
      )
      .catch(() => {
        this.patchItem(key, { state: 'error' });
      });
  }

  private patchItem(key: string, patch: Partial<UploadItem>): void {
    this.items.update((items) =>
      items.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    );
  }
}
