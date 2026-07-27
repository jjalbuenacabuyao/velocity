import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideDownload, lucideFile, lucideX } from '@ng-icons/lucide';
import { AttachmentView } from '@_shared/types';
import { formatBytes } from '@_shared/utils';

@Component({
  selector: 'vel-attachment-list',
  imports: [NgIcon],
  templateUrl: './attachment-list.html',
  styleUrl: './attachment-list.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  viewProviders: [provideIcons({ lucideDownload, lucideFile, lucideX })],
})
export class AttachmentList {
  readonly attachments = input.required<AttachmentView[]>();

  /** Shows a remove control on each entry. The parent does the removing. */
  readonly removable = input(false);

  readonly removed = output<AttachmentView>();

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
