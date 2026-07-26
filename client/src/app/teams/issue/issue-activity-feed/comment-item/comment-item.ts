import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { DateTime } from 'luxon';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePencil, lucideReply } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { AttachmentList } from '@_shared/ui-widgets/attachment-list/attachment-list';
import { AttachmentUploader } from '@_shared/ui-widgets/attachment-uploader/attachment-uploader';
import { Editor } from '@_shared/ui-widgets/editor/editor';
import { UserAvatar } from '@_shared/ui-widgets/user-avatar/user-avatar';
import { CommentAttachmentStorage } from '@core/storage/comment-attachment-storage';
import { CommentMutation } from '@core/mutations';
import { Comment } from '@_shared/types';
import { DeleteCommentAlertDialog } from '../delete-comment-alert-dialog/delete-comment-alert-dialog';

@Component({
  selector: 'vel-comment-item',
  imports: [
    AttachmentList,
    AttachmentUploader,
    Editor,
    HlmButtonImports,
    HlmTooltipImports,
    NgIcon,
    UserAvatar,
    DeleteCommentAlertDialog,
  ],
  templateUrl: './comment-item.html',
  styleUrl: './comment-item.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  viewProviders: [provideIcons({ lucidePencil, lucideReply })],
})
export class CommentItem {
  private commentMutationService = inject(CommentMutation);
  private attachmentStorage = inject(CommentAttachmentStorage);

  readonly comment = input.required<Comment>();
  readonly isReply = input(false);
  readonly currentUserId = input<string>();
  readonly workspaceId = input.required<string>();
  readonly issueId = input.required<string>();
  readonly editing = input(false);
  readonly actionsDisabled = input(false);

  readonly replyToggled = output<void>();
  readonly editRequested = output<void>();
  readonly editCancelled = output<void>();
  readonly editSaved = output<void>();

  readonly isOwn = computed(
    () => this.currentUserId() === this.comment().createdBy.id,
  );

  /** Storage objects that die with this comment — its own plus its replies'. */
  readonly attachmentPaths = computed(() => {
    const comment = this.comment();

    return [
      ...comment.attachments.map((attachment) => attachment.path),
      ...comment.replies.flatMap((reply) =>
        reply.attachments.map((attachment) => attachment.path),
      ),
    ];
  });

  readonly editDraft = signal('');

  private readonly uploader = viewChild(AttachmentUploader);

  /** An edit may clear the text as long as files remain, and vice versa. */
  readonly canSave = computed(
    () =>
      this.editDraft() !== '' ||
      (this.uploader()?.attachments().length ?? 0) > 0,
  );

  readonly uploading = computed(() => this.uploader()?.uploading() ?? false);

  // The uploader only exists while editing, so seed it as it appears.
  private readonly seedUploader = effect(() => {
    const uploader = this.uploader();
    if (!uploader) return;

    untracked(() => uploader.seed(this.comment().attachments));
  });

  readonly updateCommentMutation = injectMutation(() => ({
    ...this.commentMutationService.update(
      this.workspaceId(),
      this.issueId(),
      this.comment().id,
    ),
  }));

  getActorName(): string {
    const author = this.comment().createdBy;
    return `${author.firstName} ${author.lastName}`;
  }

  getRelativeTime(): string | null {
    return DateTime.fromISO(this.comment().createdAt).toRelative();
  }

  startEdit(): void {
    this.editDraft.set(this.comment().content);
    this.editRequested.emit();
  }

  saveEdit(): void {
    const uploader = this.uploader();

    if (
      !this.canSave() ||
      this.uploading() ||
      this.updateCommentMutation.isPending()
    ) {
      return;
    }

    const removedPaths = uploader?.removedPersistedPaths() ?? [];

    this.updateCommentMutation.mutate(
      { content: this.editDraft(), attachments: uploader?.attachments() },
      {
        onSuccess: () => {
          // Only drop the stored objects once the new set is persisted.
          void this.attachmentStorage.remove(removedPaths);
          uploader?.reset();
          this.editSaved.emit();
        },
      },
    );
  }

  cancelEdit(): void {
    void this.uploader()?.discard();
    this.editCancelled.emit();
  }
}
