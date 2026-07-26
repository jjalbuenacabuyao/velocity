import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideDownload, lucideFile } from '@ng-icons/lucide';
import { CommentAttachment } from '@_shared/types';
import { formatBytes } from '@_shared/utils';

/** Renders a comment's stored attachments: images as previews, the rest as rows. */
@Component({
  selector: 'vel-attachment-list',
  imports: [NgIcon],
  templateUrl: './attachment-list.html',
  styleUrl: './attachment-list.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  viewProviders: [provideIcons({ lucideDownload, lucideFile })],
})
export class AttachmentList {
  readonly attachments = input.required<CommentAttachment[]>();

  readonly images = computed(() =>
    this.attachments().filter((attachment) =>
      attachment.mimeType.startsWith('image/'),
    ),
  );

  readonly files = computed(() =>
    this.attachments().filter(
      (attachment) => !attachment.mimeType.startsWith('image/'),
    ),
  );

  protected readonly formatBytes = formatBytes;
}
