import {
  Component,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { injectMutation, injectQuery } from '@tanstack/angular-query';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePaperclip } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { AttachmentUploader } from '@_shared/ui-widgets/attachment-uploader/attachment-uploader';
import { Editor } from '@_shared/ui-widgets/editor/editor';
import { SlashCommandMenu } from '@_shared/ui-widgets/editor/slash-command-menu/slash-command-menu';
import { UserAvatar } from '@_shared/ui-widgets/user-avatar/user-avatar';
import { CommentMutation } from '@core/mutations';
import { CurrentUserQuery } from '@core/queries';
import { Comment, Thread } from '@_shared/types';
import { isApplePlatform } from '@_shared/utils/platform';
import { LoadError } from '@_shared/ui-widgets/load-error/load-error';

@Component({
  selector: 'vel-comment-composer',
  imports: [
    LoadError,
    AttachmentUploader,
    Editor,
    HlmButtonImports,
    SlashCommandMenu,
    NgIcon,
    UserAvatar,
  ],
  templateUrl: './comment-composer.html',
  styleUrl: './comment-composer.css',
  viewProviders: [provideIcons({ lucidePaperclip })],
})
export class CommentComposer {
  private commentMutationService = inject(CommentMutation);
  private currentUserQuery = inject(CurrentUserQuery);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly workspaceId = input.required<string>();
  readonly thread = input.required<Thread>();
  readonly parentCommentId = input<string>();

  readonly posted = output<Comment>();
  readonly cancelled = output<void>();

  readonly draft = signal('');

  readonly focused = signal(false);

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

  readonly sendHint = `${isApplePlatform() ? '⌘' : 'Ctrl'}⏎ to send`;

  readonly meQuery = injectQuery(() => this.currentUserQuery.getMe());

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

  protected onFocusIn(): void {
    this.focused.set(true);
  }

  protected onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    if (next && this.host.nativeElement.contains(next)) return;

    this.focused.set(false);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      this.post();
    }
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
