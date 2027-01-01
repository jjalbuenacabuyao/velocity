import {
  Component,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { injectMutation } from '@tanstack/angular-query';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePaperclip } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { ComposerCard } from '@_shared/ui-widgets/composer-card/composer-card';
import { AttachmentUploader } from '@_shared/ui-widgets/attachment-uploader/attachment-uploader';
import { Editor } from '@_shared/ui-widgets/editor/editor';
import { SlashCommandMenu } from '@_shared/ui-widgets/editor/slash-command-menu/slash-command-menu';
import { CommentMutation } from '@core/mutations';
import { Comment, Thread } from '@_shared/types';
import { LoadError } from '@_shared/ui-widgets/load-error/load-error';

@Component({
  selector: 'vel-comment-composer',
  imports: [
    LoadError,
    AttachmentUploader,
    ComposerCard,
    Editor,
    HlmButtonImports,
    SlashCommandMenu,
    NgIcon,
  ],
  templateUrl: './comment-composer.html',
  viewProviders: [provideIcons({ lucidePaperclip })],
})
export class CommentComposer {
  private commentMutationService = inject(CommentMutation);

  readonly workspaceId = input.required<string>();
  readonly thread = input.required<Thread>();
  readonly parentCommentId = input<string>();

  readonly posted = output<Comment>();
  readonly cancelled = output<void>();

  readonly draft = signal('');

  private readonly uploader = viewChild(AttachmentUploader);
  private readonly editor = viewChild(Editor);

  readonly canPost = computed(
    () =>
      this.draft() !== '' || (this.uploader()?.attachments().length ?? 0) > 0,
  );

  readonly uploading = computed(() => this.uploader()?.uploading() ?? false);

  readonly hasItems = computed(() => this.uploader()?.hasItems() ?? false);

  readonly placeholder = computed(() =>
    this.parentCommentId()
      ? 'Write a reply...'
      : 'Post an update or leave a comment...',
  );

  readonly createCommentMutation = injectMutation(() => ({
    ...this.commentMutationService.create(this.workspaceId(), this.thread()),
  }));

  // A reply box only appears when asked for, so it takes the caret. The one at
  // the top of the feed is always there and must not.
  private readonly focusReply = afterNextRender(() => {
    if (this.parentCommentId()) this.editor()?.focusAtEnd();
  });

  post(): void {
    const uploader = this.uploader();

    if (
      !this.canPost() ||
      this.uploading() ||
      this.createCommentMutation.isPending()
    ) {
      return;
    }

    this.createCommentMutation.mutate(
      {
        content: this.draft(),
        parentCommentId: this.parentCommentId(),
        attachments: uploader?.attachments(),
      },
      {
        onSuccess: (comment) => {
          this.draft.set('');
          this.editor()?.clear();
          uploader?.reset();
          this.posted.emit(comment);
        },
      },
    );
  }

  cancel(): void {
    this.draft.set('');
    void this.uploader()?.discard();
    this.cancelled.emit();
  }

  protected attach(): void {
    this.uploader()?.openFilePicker();
  }

  protected onDragOver(event: DragEvent): void {
    this.uploader()?.onDragOver(event);
  }

  protected onDragLeave(): void {
    this.uploader()?.onDragLeave();
  }

  protected onDrop(event: DragEvent): void {
    this.uploader()?.onDrop(event);
  }
}
