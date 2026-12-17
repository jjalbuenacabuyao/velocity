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
import { params } from '@signality/core';
import {
  injectMutation,
  injectQuery,
} from '@tanstack/angular-query-experimental';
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
import { IssueAttachmentQuery } from '@core/queries';
import { IssueAttachmentMutation } from '@core/mutations';
import { injectIssueFeedRealtime } from '@core/realtime';
import {
  AttachmentStorage,
  AttachmentTarget,
  AttachmentUploadHandle,
  MAX_ATTACHMENTS_PER_ISSUE,
  MAX_ATTACHMENT_BYTES,
} from '@core/storage/attachment-storage';
import {
  AttachmentInput,
  AttachmentView,
  Issue,
  IssueAttachment,
} from '@_shared/types';
import { AttachmentList } from '@_shared/ui-widgets/attachment-list/attachment-list';
import { formatBytes } from '@_shared/utils';
import { DeleteAttachmentAlertDialog } from './delete-attachment-alert-dialog/delete-attachment-alert-dialog';

type UploadItem = {
  /** Local id — the attachment has no server id until the POST comes back. */
  key: string;
  fileName: string;
  size: number;
  mimeType: string;
  state: 'uploading' | 'saving' | 'error';
  progress: number;
  handle?: AttachmentUploadHandle;
  /** Kept so a failed upload can be retried without re-picking the file. */
  file?: File;
};

@Component({
  selector: 'vel-issue-attachments',
  imports: [
    AttachmentList,
    DeleteAttachmentAlertDialog,
    HlmButtonImports,
    HlmProgressImports,
    NgIcon,
  ],
  templateUrl: './issue-attachments.html',
  styleUrl: './issue-attachments.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  viewProviders: [
    provideIcons({ lucideFile, lucideImage, lucidePaperclip, lucideX }),
  ],
})
export class IssueAttachments {
  private storage = inject(AttachmentStorage);
  private issueAttachmentQueryService = inject(IssueAttachmentQuery);
  private issueAttachmentMutationService = inject(IssueAttachmentMutation);

  // Refcounted, so holding it alongside the activity feed is fine — it just
  // means attachments still refresh if the feed is ever not rendered.
  private readonly realtimeFeed = injectIssueFeedRealtime();

  readonly issue = input.required<Issue>();

  private routeParams = params<{ workspaceId: string }>();
  protected readonly workspaceId = computed(
    () => this.routeParams().workspaceId,
  );

  private readonly fileInput =
    viewChild.required<ElementRef<HTMLInputElement>>('fileInput');

  private readonly removeDialog = viewChild.required(
    DeleteAttachmentAlertDialog,
  );

  protected readonly items = signal<UploadItem[]>([]);
  protected readonly dragging = signal(false);

  protected readonly attachmentsQuery = injectQuery(() => ({
    ...this.issueAttachmentQueryService.getIssueAttachments(
      this.workspaceId()!,
      this.issue().id,
    ),
    enabled: this.workspaceId() !== undefined,
  }));

  protected readonly attachments = computed<IssueAttachment[]>(
    () => this.attachmentsQuery.data() ?? [],
  );

  protected readonly hasAny = computed(
    () => this.attachments().length > 0 || this.items().length > 0,
  );

  private readonly createMutation = injectMutation(() => ({
    ...this.issueAttachmentMutationService.create(
      this.workspaceId()!,
      this.issue().id,
    ),
  }));

  protected readonly formatBytes = formatBytes;

  protected openFilePicker(): void {
    this.fileInput().nativeElement.click();
  }

  protected onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.addFiles(Array.from(input.files ?? []));
    input.value = '';
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);

    this.addFiles(Array.from(event.dataTransfer?.files ?? []));
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(true);
  }

  protected onDragLeave(): void {
    this.dragging.set(false);
  }

  protected isImage(mimeType: string): boolean {
    return mimeType.startsWith('image/');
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

  protected async discard(key: string): Promise<void> {
    const item = this.items().find((candidate) => candidate.key === key);
    if (!item) return;

    this.items.update((items) =>
      items.filter((candidate) => candidate.key !== key),
    );

    await item.handle?.abort();
  }

  protected requestRemove(attachment: AttachmentView): void {
    this.removeDialog().open(attachment);
  }

  private addFiles(files: File[]): void {
    if (files.length === 0) return;

    const used = this.attachments().length + this.items().length;
    const room = MAX_ATTACHMENTS_PER_ISSUE - used;
    if (room <= 0) {
      toast.error(`You can attach up to ${MAX_ATTACHMENTS_PER_ISSUE} files.`);
      return;
    }

    if (files.length > room) {
      toast.error(`You can attach up to ${MAX_ATTACHMENTS_PER_ISSUE} files.`);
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

  /**
   * Unlike a comment's uploader there is no save button to stage against, so
   * each file is persisted the moment its bytes land. One request per file
   * keeps a single failure from losing the whole selection.
   */
  private startUpload(file: File): void {
    const key = crypto.randomUUID();
    const target = {
      workspaceId: this.workspaceId()!,
      issueId: this.issue().id,
    };

    const handle = this.storage.upload(file, target, (percent) =>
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
      .then((attachment) => this.save(key, target, attachment))
      .catch(() => {
        this.patchItem(key, { state: 'error' });
      });
  }

  private async save(
    key: string,
    target: AttachmentTarget,
    attachment: AttachmentInput,
  ): Promise<void> {
    this.patchItem(key, { state: 'saving', progress: 100 });

    try {
      // Not mutate(): the callbacks passed to it only run for the latest call,
      // and several files can be saving at once.
      await this.createMutation.mutateAsync({ attachments: [attachment] });
      this.dropItem(key);
    } catch {
      this.patchItem(key, { state: 'error' });
      // A retry uploads the file again, so don't keep this copy.
      await this.storage.discard(target, attachment.id);
    }
  }

  private patchItem(key: string, patch: Partial<UploadItem>): void {
    this.items.update((items) =>
      items.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    );
  }

  private dropItem(key: string): void {
    this.items.update((items) => items.filter((item) => item.key !== key));
  }
}
