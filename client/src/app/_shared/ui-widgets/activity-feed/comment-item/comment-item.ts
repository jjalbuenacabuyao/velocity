import {
  Component,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { injectMutation } from '@tanstack/angular-query';
import { DateTime } from 'luxon';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePencil, lucideReply } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { AttachmentList } from '@_shared/ui-widgets/attachment-list/attachment-list';
import { AttachmentUploader } from '@_shared/ui-widgets/attachment-uploader/attachment-uploader';
import { CodeBlockActions } from '@_shared/ui-widgets/code-block-actions/code-block-actions';
import { Editor } from '@_shared/ui-widgets/editor/editor';
import { SlashCommandMenu } from '@_shared/ui-widgets/editor/slash-command-menu/slash-command-menu';
import { UserAvatar } from '@_shared/ui-widgets/user-avatar/user-avatar';
import { CommentMutation } from '@core/mutations';
import { Comment, Thread } from '@_shared/types';
import { DeleteCommentAlertDialog } from '../delete-comment-alert-dialog/delete-comment-alert-dialog';
import { LoadError } from '@_shared/ui-widgets/load-error/load-error';

@Component({
  selector: 'vel-comment-item',
  imports: [
    LoadError,
    AttachmentList,
    AttachmentUploader,
    CodeBlockActions,
    Editor,
    HlmButtonImports,
    SlashCommandMenu,
    HlmTooltipImports,
    NgIcon,
    UserAvatar,
    DeleteCommentAlertDialog,
  ],
  templateUrl: './comment-item.html',
  styleUrl: './comment-item.css',
  viewProviders: [provideIcons({ lucidePencil, lucideReply })],
})
export class CommentItem {
  private commentMutationService = inject(CommentMutation);

  readonly comment = input.required<Comment>();
  readonly isReply = input(false);
  readonly currentUserId = input<string>();
  readonly workspaceId = input.required<string>();
  readonly thread = input.required<Thread>();
  readonly editing = input(false);
  readonly actionsDisabled = input(false);

  readonly replyToggled = output<void>();
  readonly editRequested = output<void>();
  readonly editCancelled = output<void>();
  readonly editSaved = output<void>();

  readonly isOwn = computed(
    () => this.currentUserId() === this.comment().createdBy.id,
  );

  readonly editDraft = signal('');

  private readonly uploader = viewChild(AttachmentUploader);
  private readonly editBox = viewChild(Editor);

  readonly canSave = computed(
    () =>
      this.editDraft() !== '' ||
      (this.uploader()?.attachments().length ?? 0) > 0,
  );

  readonly uploading = computed(() => this.uploader()?.uploading() ?? false);

  private readonly seedUploader = effect(() => {
    const uploader = this.uploader();
    if (!uploader) return;

    untracked(() => uploader.seed(this.comment().attachments));
  });

  // After render, so that the box already holds the comment's text.
  private readonly focusEditBox = afterRenderEffect(() => {
    const editor = this.editBox();
    untracked(() => editor?.focusAtEnd());
  });

  readonly updateCommentMutation = injectMutation(() => ({
    ...this.commentMutationService.update(
      this.workspaceId(),
      this.thread(),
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

    this.updateCommentMutation.mutate(
      { content: this.editDraft(), attachments: uploader?.attachments() },
      {
        onSuccess: () => {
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
